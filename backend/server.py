"""
Bundesamt für Justiz - Raum- und Parkplatzbuchungstool
FastAPI Backend with JWT auth, MongoDB, QR-codes
"""
from dotenv import load_dotenv
load_dotenv()

import os
import io
import base64
import secrets
from datetime import datetime, timezone, timedelta
from typing import Optional, List, Annotated, Literal

import jwt
import bcrypt
import qrcode
from bson import ObjectId
from fastapi import FastAPI, HTTPException, Depends, Request, Response, APIRouter, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field, BeforeValidator, ConfigDict
from contextlib import asynccontextmanager


# ---------- Config ----------
MONGO_URL = os.environ["MONGO_URL"]
DB_NAME = os.environ["DB_NAME"]
JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGORITHM = "HS256"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "admin@bfj.bund.de")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Admin123!")
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000")

# ---------- MongoDB ----------
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]


# ---------- Helpers ----------
def _validate_object_id(v):
    if isinstance(v, ObjectId):
        return str(v)
    if isinstance(v, str):
        return v
    raise ValueError("Invalid id")


PyObjectId = Annotated[str, BeforeValidator(_validate_object_id)]


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        token = request.query_params.get("token")
    if not token:
        raise HTTPException(status_code=401, detail="Nicht authentifiziert")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Ungültiger Token-Typ")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="Benutzer nicht gefunden")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token abgelaufen")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Ungültiges Token")


async def require_admin(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Administrator-Rechte erforderlich")
    return user


def doc_out(doc: dict) -> dict:
    """Convert MongoDB doc to JSON-safe dict."""
    if not doc:
        return doc
    out = dict(doc)
    if "_id" in out:
        out["id"] = str(out["_id"])
        del out["_id"]
    out.pop("password_hash", None)
    return out


# ---------- Models ----------
class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str = Field(min_length=1)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[Literal["admin", "user"]] = None
    labels: Optional[List[str]] = None


class PropertyIn(BaseModel):
    name: str
    address: Optional[str] = ""


class FloorIn(BaseModel):
    property_id: str
    name: str
    floor_plan_url: Optional[str] = None  # data URL or external image


class DeskIn(BaseModel):
    property_id: str
    floor_id: str
    name: str
    type: Literal["Standard", "Führungskraft", "Sachbearbeiter"] = "Standard"
    equipment: List[str] = []
    x: float = 0.0  # position on floor plan (0..100 %)
    y: float = 0.0
    allowed_roles: List[str] = []  # restrict booking


class RoomIn(BaseModel):
    property_id: str
    floor_id: str
    name: str
    capacity: int = 4
    equipment: List[str] = []
    allowed_roles: List[str] = []


class ParkingIn(BaseModel):
    property_id: str
    name: str
    type: Literal["Standard", "Elektro", "Barrierefrei"] = "Standard"
    allowed_roles: List[str] = []


class BookingIn(BaseModel):
    resource_id: str
    resource_type: Literal["desk", "room", "parking"]
    date: str  # YYYY-MM-DD
    time_slot: Optional[str] = None  # for rooms: "09-10"
    is_anonymous: bool = False
    on_behalf_of: Optional[str] = None  # user id


class WaitlistIn(BaseModel):
    resource_id: str
    resource_type: Literal["desk", "room", "parking"]
    date: str
    time_slot: Optional[str] = None


class RuleIn(BaseModel):
    name: str
    max_advance_days: int = 90  # how far in future bookings allowed
    max_bookings_per_day: int = 1
    applies_to_roles: List[str] = []  # empty = all
    applies_to_resource_types: List[str] = []  # empty = all


class LabelIn(BaseModel):
    name: str
    color: str = "#003c7d"


# ---------- App ----------
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Indexes
    await db.users.create_index("email", unique=True)
    await db.bookings.create_index([("resource_id", 1), ("date", 1), ("time_slot", 1)])
    await db.bookings.create_index("user_id")
    await db.waitlist.create_index([("resource_id", 1), ("date", 1), ("time_slot", 1)])
    await db.favorites.create_index([("user_id", 1), ("resource_type", 1)])

    # Seed admin
    existing = await db.users.find_one({"email": ADMIN_EMAIL})
    if not existing:
        await db.users.insert_one({
            "email": ADMIN_EMAIL.lower(),
            "password_hash": hash_password(ADMIN_PASSWORD),
            "name": "Administrator BfJ",
            "role": "admin",
            "labels": [],
            "created_at": datetime.now(timezone.utc),
        })
    elif not verify_password(ADMIN_PASSWORD, existing["password_hash"]):
        await db.users.update_one(
            {"email": ADMIN_EMAIL},
            {"$set": {"password_hash": hash_password(ADMIN_PASSWORD)}},
        )

    # Seed demo user
    demo_email = "user@bfj.bund.de"
    demo_user = await db.users.find_one({"email": demo_email})
    if not demo_user:
        await db.users.insert_one({
            "email": demo_email,
            "password_hash": hash_password("User123!"),
            "name": "Anna Schmidt",
            "role": "user",
            "labels": ["Ersthelferin"],
            "created_at": datetime.now(timezone.utc),
        })

    # Seed demo data if empty
    if await db.properties.count_documents({}) == 0:
        await seed_demo_data()

    yield
    client.close()


async def seed_demo_data():
    """Seed BfJ real-world counts: 3 Liegenschaften, 920 Arbeitsplätze, 15 Räume, 400 Parkplätze."""
    # Real BfJ distribution across 3 properties (920 desks / 15 rooms / 400 parking total)
    property_specs = [
        {"name": "Hauptgebäude", "address": "Adenauerallee 99-103, 53113 Bonn",
         "desks": 500, "rooms": 7, "parkings": 200, "floors": ["EG", "1. OG", "2. OG", "3. OG", "4. OG"]},
        {"name": "Nebengebäude A", "address": "Adenauerallee 99, 53113 Bonn",
         "desks": 240, "rooms": 4, "parkings": 120, "floors": ["EG", "1. OG", "2. OG", "3. OG"]},
        {"name": "Nebengebäude B", "address": "Adenauerallee 103, 53113 Bonn",
         "desks": 180, "rooms": 4, "parkings": 80, "floors": ["EG", "1. OG", "2. OG"]},
    ]

    properties = [{"name": s["name"], "address": s["address"],
                   "created_at": datetime.now(timezone.utc)} for s in property_specs]
    res = await db.properties.insert_many(properties)
    prop_ids = [str(_id) for _id in res.inserted_ids]

    floor_ids_by_prop = {}
    for pid, spec in zip(prop_ids, property_specs):
        floors = [{"property_id": pid, "name": fn, "floor_plan_url": None,
                   "created_at": datetime.now(timezone.utc)} for fn in spec["floors"]]
        r = await db.floors.insert_many(floors)
        floor_ids_by_prop[pid] = [str(_id) for _id in r.inserted_ids]

    # Desks: distribute across floors of each property
    desks = []
    for pi, (pid, spec) in enumerate(zip(prop_ids, property_specs)):
        n_floors = len(spec["floors"])
        desks_per_floor = spec["desks"] // n_floors
        remainder = spec["desks"] % n_floors
        for fi, fid in enumerate(floor_ids_by_prop[pid]):
            count = desks_per_floor + (1 if fi < remainder else 0)
            for d in range(count):
                desks.append({
                    "property_id": pid,
                    "floor_id": fid,
                    "name": f"AP-{pi+1}.{fi}.{d+1:03d}",
                    "type": "Führungskraft" if d % 25 == 0 else "Standard",
                    "equipment": (["2 Monitore", "Stehschreibtisch", "Dockingstation"] if d % 3 == 0
                                  else ["1 Monitor", "Dockingstation"]),
                    "x": (d % 10) * 10 + 2,
                    "y": (d // 10) * 12 + 2,
                    "allowed_roles": [],
                    "created_at": datetime.now(timezone.utc),
                })
    if desks:
        await db.desks.insert_many(desks)

    # Rooms: per property
    rooms = []
    for pi, (pid, spec) in enumerate(zip(prop_ids, property_specs)):
        for ri in range(spec["rooms"]):
            cap_options = [4, 6, 8, 12, 16, 20, 30]
            rooms.append({
                "property_id": pid,
                "floor_id": floor_ids_by_prop[pid][ri % len(floor_ids_by_prop[pid])],
                "name": f"Konferenzraum {pi+1}.{ri+1}",
                "capacity": cap_options[ri % len(cap_options)],
                "equipment": ["Beamer", "Whiteboard", "Videokonferenz"] if ri % 2 == 0
                             else ["Beamer", "Whiteboard"],
                "allowed_roles": [],
                "created_at": datetime.now(timezone.utc),
            })
    if rooms:
        await db.rooms.insert_many(rooms)

    # Parkings per property
    parkings = []
    for pi, (pid, spec) in enumerate(zip(prop_ids, property_specs)):
        for k in range(spec["parkings"]):
            ptype = "Barrierefrei" if k % 25 == 0 else ("Elektro" if k % 10 == 0 else "Standard")
            parkings.append({
                "property_id": pid,
                "name": f"P-{pi+1}-{k+1:03d}",
                "type": ptype,
                "allowed_roles": [],
                "created_at": datetime.now(timezone.utc),
            })
    if parkings:
        await db.parkings.insert_many(parkings)

    # Default labels (Funktionsträger)
    await db.labels.insert_many([
        {"name": "Ersthelfer/in", "color": "#c62828"},
        {"name": "Brandschutzhelfer/in", "color": "#ef6c00"},
        {"name": "Evakuierungshelfer/in", "color": "#2e7d32"},
        {"name": "Sicherheitsbeauftragte/r", "color": "#5e35b1"},
    ])

    # Default rule (applies to all bookable resources incl. rooms)
    await db.rules.insert_one({
        "name": "Standardregel",
        "max_advance_days": 90,
        "max_bookings_per_day": 1,
        "applies_to_roles": [],
        "applies_to_resource_types": ["desk", "room", "parking"],
        "created_at": datetime.now(timezone.utc),
    })

    # Seed demo functional-role users with today's bookings (for "Heute vor Ort" demo)
    await _seed_functional_users(prop_ids)


async def _seed_functional_users(prop_ids: list):
    """Create demo users with labels and book them in today so 'Heute vor Ort' has content."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    demo_people = [
        ("Anna Schmidt",      "anna.schmidt@bfj.bund.de",     ["Ersthelfer/in"]),
        ("Markus Weber",      "markus.weber@bfj.bund.de",     ["Brandschutzhelfer/in"]),
        ("Julia Becker",      "julia.becker@bfj.bund.de",     ["Ersthelfer/in", "Evakuierungshelfer/in"]),
        ("Tobias Lange",      "tobias.lange@bfj.bund.de",     ["Evakuierungshelfer/in"]),
        ("Sophie Hartmann",   "sophie.hartmann@bfj.bund.de",  ["Sicherheitsbeauftragte/r"]),
        ("Daniel Fischer",    "daniel.fischer@bfj.bund.de",   ["Brandschutzhelfer/in", "Ersthelfer/in"]),
        ("Lea Krüger",        "lea.krueger@bfj.bund.de",      ["Ersthelfer/in"]),
        ("Philipp Wagner",    "philipp.wagner@bfj.bund.de",   ["Evakuierungshelfer/in"]),
    ]
    user_ids = []
    for name, email, labels in demo_people:
        existing = await db.users.find_one({"email": email})
        if existing:
            user_ids.append(str(existing["_id"]))
            continue
        r = await db.users.insert_one({
            "email": email.lower(),
            "password_hash": hash_password("Demo123!"),
            "name": name,
            "role": "user",
            "labels": labels,
            "created_at": datetime.now(timezone.utc),
        })
        user_ids.append(str(r.inserted_id))

    # Pick distinct desks from different properties/floors and create bookings for today
    bookings = []
    used_desk_ids = set()
    for i, uid in enumerate(user_ids):
        prop_id = prop_ids[i % len(prop_ids)]
        # Fetch a few desks of this property, then pick first unused one
        desk = None
        async for d in db.desks.find({"property_id": prop_id}).skip(i * 7).limit(20):
            if str(d["_id"]) not in used_desk_ids:
                desk = d
                break
        if not desk:
            # fallback: any unused desk
            async for d in db.desks.find({"property_id": prop_id}).limit(50):
                if str(d["_id"]) not in used_desk_ids:
                    desk = d
                    break
        if not desk:
            continue
        used_desk_ids.add(str(desk["_id"]))
        bookings.append({
            "resource_id": str(desk["_id"]),
            "resource_type": "desk",
            "date": today,
            "time_slot": None,
            "user_id": uid,
            "booked_by": uid,
            "is_anonymous": False,
            "created_at": datetime.now(timezone.utc),
        })
    if bookings:
        await db.bookings.insert_many(bookings)


app = FastAPI(title="BfJ Buchungssystem", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

api = APIRouter(prefix="/api")


# ---------- Health ----------
@api.get("/health")
async def health():
    return {"status": "ok", "service": "BfJ Buchungstool"}


# ---------- Auth ----------
@api.post("/auth/register")
async def register(data: RegisterIn, response: Response):
    email = data.email.lower()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="E-Mail bereits registriert")
    user_doc = {
        "email": email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "role": "user",
        "labels": [],
        "created_at": datetime.now(timezone.utc),
    }
    r = await db.users.insert_one(user_doc)
    user_id = str(r.inserted_id)
    token = create_access_token(user_id, email, "user")
    response.set_cookie("access_token", token, httponly=True, secure=False,
                        samesite="lax", max_age=12*3600, path="/")
    return {"token": token, "user": {"id": user_id, "email": email, "name": data.name, "role": "user", "labels": []}}


@api.post("/auth/login")
async def login(data: LoginIn, response: Response):
    email = data.email.lower()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Ungültige Anmeldedaten")
    user_id = str(user["_id"])
    token = create_access_token(user_id, email, user.get("role", "user"))
    response.set_cookie("access_token", token, httponly=True, secure=False,
                        samesite="lax", max_age=12*3600, path="/")
    return {
        "token": token,
        "user": {
            "id": user_id,
            "email": email,
            "name": user["name"],
            "role": user.get("role", "user"),
            "labels": user.get("labels", []),
        },
    }


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return doc_out(user)


# ---------- Users (admin) ----------
@api.get("/users")
async def list_users(_: dict = Depends(require_admin)):
    cursor = db.users.find({})
    users = [doc_out(u) async for u in cursor]
    return users


@api.patch("/users/{user_id}")
async def update_user(user_id: str, data: UserUpdate, _: dict = Depends(require_admin)):
    update = {k: v for k, v in data.model_dump(exclude_none=True).items()}
    if not update:
        raise HTTPException(status_code=400, detail="Keine Änderungen")
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": update})
    u = await db.users.find_one({"_id": ObjectId(user_id)})
    return doc_out(u)


@api.delete("/users/{user_id}")
async def delete_user(user_id: str, _: dict = Depends(require_admin)):
    await db.users.delete_one({"_id": ObjectId(user_id)})
    await db.bookings.delete_many({"user_id": user_id})
    return {"ok": True}


# ---------- Labels ----------
@api.get("/labels")
async def list_labels(_: dict = Depends(get_current_user)):
    return [doc_out(l) async for l in db.labels.find({})]


@api.post("/labels")
async def create_label(data: LabelIn, _: dict = Depends(require_admin)):
    r = await db.labels.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.labels.find_one({"_id": r.inserted_id}))


@api.delete("/labels/{label_id}")
async def delete_label(label_id: str, _: dict = Depends(require_admin)):
    await db.labels.delete_one({"_id": ObjectId(label_id)})
    return {"ok": True}


# ---------- Properties / Floors ----------
@api.get("/properties")
async def list_properties(_: dict = Depends(get_current_user)):
    return [doc_out(p) async for p in db.properties.find({})]


@api.post("/properties")
async def create_property(data: PropertyIn, _: dict = Depends(require_admin)):
    r = await db.properties.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.properties.find_one({"_id": r.inserted_id}))


@api.delete("/properties/{prop_id}")
async def delete_property(prop_id: str, _: dict = Depends(require_admin)):
    await db.properties.delete_one({"_id": ObjectId(prop_id)})
    await db.floors.delete_many({"property_id": prop_id})
    await db.desks.delete_many({"property_id": prop_id})
    await db.rooms.delete_many({"property_id": prop_id})
    await db.parkings.delete_many({"property_id": prop_id})
    return {"ok": True}


@api.get("/floors")
async def list_floors(property_id: Optional[str] = None, _: dict = Depends(get_current_user)):
    q = {"property_id": property_id} if property_id else {}
    return [doc_out(f) async for f in db.floors.find(q)]


@api.post("/floors")
async def create_floor(data: FloorIn, _: dict = Depends(require_admin)):
    r = await db.floors.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.floors.find_one({"_id": r.inserted_id}))


@api.patch("/floors/{floor_id}")
async def update_floor(floor_id: str, data: dict, _: dict = Depends(require_admin)):
    # accept floor_plan_url update (data URL of image)
    allowed = {k: v for k, v in data.items() if k in {"name", "floor_plan_url"}}
    await db.floors.update_one({"_id": ObjectId(floor_id)}, {"$set": allowed})
    return doc_out(await db.floors.find_one({"_id": ObjectId(floor_id)}))


@api.delete("/floors/{floor_id}")
async def delete_floor(floor_id: str, _: dict = Depends(require_admin)):
    await db.floors.delete_one({"_id": ObjectId(floor_id)})
    return {"ok": True}


# ---------- Desks ----------
@api.get("/desks")
async def list_desks(
    property_id: Optional[str] = None,
    floor_id: Optional[str] = None,
    search: Optional[str] = None,
    _: dict = Depends(get_current_user),
):
    q = {}
    if property_id:
        q["property_id"] = property_id
    if floor_id:
        q["floor_id"] = floor_id
    if search:
        q["name"] = {"$regex": search, "$options": "i"}
    return [doc_out(d) async for d in db.desks.find(q).limit(1000)]


@api.post("/desks")
async def create_desk(data: DeskIn, _: dict = Depends(require_admin)):
    r = await db.desks.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.desks.find_one({"_id": r.inserted_id}))


@api.patch("/desks/{desk_id}")
async def update_desk(desk_id: str, data: dict, _: dict = Depends(require_admin)):
    allowed = {k: v for k, v in data.items() if k in
               {"name", "type", "equipment", "x", "y", "allowed_roles", "floor_id", "property_id"}}
    await db.desks.update_one({"_id": ObjectId(desk_id)}, {"$set": allowed})
    return doc_out(await db.desks.find_one({"_id": ObjectId(desk_id)}))


@api.delete("/desks/{desk_id}")
async def delete_desk(desk_id: str, _: dict = Depends(require_admin)):
    await db.desks.delete_one({"_id": ObjectId(desk_id)})
    return {"ok": True}


# ---------- Rooms ----------
@api.get("/rooms")
async def list_rooms(property_id: Optional[str] = None, _: dict = Depends(get_current_user)):
    q = {"property_id": property_id} if property_id else {}
    return [doc_out(r) async for r in db.rooms.find(q)]


@api.post("/rooms")
async def create_room(data: RoomIn, _: dict = Depends(require_admin)):
    r = await db.rooms.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.rooms.find_one({"_id": r.inserted_id}))


@api.patch("/rooms/{room_id}")
async def update_room(room_id: str, data: dict, _: dict = Depends(require_admin)):
    allowed = {k: v for k, v in data.items() if k in
               {"name", "capacity", "equipment", "allowed_roles", "floor_id", "property_id"}}
    await db.rooms.update_one({"_id": ObjectId(room_id)}, {"$set": allowed})
    return doc_out(await db.rooms.find_one({"_id": ObjectId(room_id)}))


@api.delete("/rooms/{room_id}")
async def delete_room(room_id: str, _: dict = Depends(require_admin)):
    await db.rooms.delete_one({"_id": ObjectId(room_id)})
    return {"ok": True}


# ---------- Parkings ----------
@api.get("/parkings")
async def list_parkings(property_id: Optional[str] = None, _: dict = Depends(get_current_user)):
    q = {"property_id": property_id} if property_id else {}
    return [doc_out(p) async for p in db.parkings.find(q)]


@api.post("/parkings")
async def create_parking(data: ParkingIn, _: dict = Depends(require_admin)):
    r = await db.parkings.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.parkings.find_one({"_id": r.inserted_id}))


@api.patch("/parkings/{parking_id}")
async def update_parking(parking_id: str, data: dict, _: dict = Depends(require_admin)):
    allowed = {k: v for k, v in data.items() if k in {"name", "type", "allowed_roles", "property_id"}}
    await db.parkings.update_one({"_id": ObjectId(parking_id)}, {"$set": allowed})
    return doc_out(await db.parkings.find_one({"_id": ObjectId(parking_id)}))


@api.delete("/parkings/{parking_id}")
async def delete_parking(parking_id: str, _: dict = Depends(require_admin)):
    await db.parkings.delete_one({"_id": ObjectId(parking_id)})
    return {"ok": True}


# ---------- Bookings ----------
async def _enrich_booking(b: dict) -> dict:
    out = doc_out(b)
    rt = out["resource_type"]
    coll = {"desk": db.desks, "room": db.rooms, "parking": db.parkings}[rt]
    try:
        r = await coll.find_one({"_id": ObjectId(out["resource_id"])})
        out["resource_name"] = r["name"] if r else "Unbekannt"
    except Exception:
        out["resource_name"] = "Unbekannt"
    if out.get("user_id"):
        try:
            u = await db.users.find_one({"_id": ObjectId(out["user_id"])})
            out["user_name"] = u["name"] if u else "Unbekannt"
        except Exception:
            out["user_name"] = "Unbekannt"
    return out


@api.get("/bookings")
async def list_bookings(
    date: Optional[str] = None,
    resource_type: Optional[str] = None,
    mine: bool = False,
    user: dict = Depends(get_current_user),
):
    q = {}
    if date:
        q["date"] = date
    if resource_type:
        q["resource_type"] = resource_type
    if mine:
        q["user_id"] = user["_id"]
    cursor = db.bookings.find(q).sort("date", -1).limit(500)
    items = []
    async for b in cursor:
        enriched = await _enrich_booking(b)
        # Privacy: if anonymous and not own booking and not admin, hide user
        if enriched.get("is_anonymous") and enriched.get("user_id") != user["_id"] and user.get("role") != "admin":
            enriched["user_name"] = "Anonym"
            enriched["user_id"] = None
        items.append(enriched)
    return items


@api.post("/bookings")
async def create_booking(data: BookingIn, user: dict = Depends(get_current_user)):
    # Validate resource exists
    coll_map = {"desk": db.desks, "room": db.rooms, "parking": db.parkings}
    try:
        resource = await coll_map[data.resource_type].find_one({"_id": ObjectId(data.resource_id)})
    except Exception:
        resource = None
    if not resource:
        raise HTTPException(status_code=404, detail="Ressource nicht gefunden")

    # Allowed roles check
    allowed_roles = resource.get("allowed_roles", []) or []
    if allowed_roles and user.get("role") not in allowed_roles and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Keine Berechtigung für diese Ressource")

    # Conflict check
    conflict_q = {
        "resource_id": data.resource_id,
        "date": data.date,
    }
    if data.time_slot:
        conflict_q["time_slot"] = data.time_slot
    existing = await db.bookings.find_one(conflict_q)
    if existing:
        raise HTTPException(status_code=409, detail="Bereits gebucht")

    # Max advance days rule
    try:
        booking_date = datetime.strptime(data.date, "%Y-%m-%d").date()
        today = datetime.now(timezone.utc).date()
        days_ahead = (booking_date - today).days
        rule = await db.rules.find_one({"applies_to_resource_types": data.resource_type})
        max_advance = (rule or {}).get("max_advance_days", 90)
        if days_ahead > max_advance:
            raise HTTPException(status_code=400, detail=f"Buchung max. {max_advance} Tage im Voraus möglich")
        if days_ahead < 0:
            raise HTTPException(status_code=400, detail="Datum liegt in der Vergangenheit")
    except ValueError:
        raise HTTPException(status_code=400, detail="Ungültiges Datum")

    target_user_id = user["_id"]
    if data.on_behalf_of:
        if user.get("role") != "admin":
            # delegated booking permission
            perm = await db.delegations.find_one({"from_user_id": data.on_behalf_of, "to_user_id": user["_id"]})
            if not perm:
                raise HTTPException(status_code=403, detail="Keine Freigabe für diesen Nutzer")
        target_user_id = data.on_behalf_of

    booking = {
        "resource_id": data.resource_id,
        "resource_type": data.resource_type,
        "date": data.date,
        "time_slot": data.time_slot,
        "user_id": target_user_id,
        "booked_by": user["_id"],
        "is_anonymous": data.is_anonymous,
        "created_at": datetime.now(timezone.utc),
    }
    r = await db.bookings.insert_one(booking)
    b = await db.bookings.find_one({"_id": r.inserted_id})
    return await _enrich_booking(b)


@api.delete("/bookings/{booking_id}")
async def delete_booking(booking_id: str, user: dict = Depends(get_current_user)):
    b = await db.bookings.find_one({"_id": ObjectId(booking_id)})
    if not b:
        raise HTTPException(status_code=404, detail="Buchung nicht gefunden")
    if b["user_id"] != user["_id"] and b.get("booked_by") != user["_id"] and user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Keine Berechtigung")
    await db.bookings.delete_one({"_id": ObjectId(booking_id)})

    # Promote first waitlist entry
    wl = await db.waitlist.find_one_and_delete({
        "resource_id": b["resource_id"],
        "date": b["date"],
        "time_slot": b.get("time_slot"),
    }, sort=[("created_at", 1)])
    if wl:
        await db.bookings.insert_one({
            "resource_id": wl["resource_id"],
            "resource_type": wl["resource_type"],
            "date": wl["date"],
            "time_slot": wl.get("time_slot"),
            "user_id": wl["user_id"],
            "booked_by": wl["user_id"],
            "is_anonymous": False,
            "created_at": datetime.now(timezone.utc),
            "from_waitlist": True,
        })
    return {"ok": True}


# ---------- Waitlist ----------
@api.post("/waitlist")
async def add_to_waitlist(data: WaitlistIn, user: dict = Depends(get_current_user)):
    existing = await db.waitlist.find_one({
        "resource_id": data.resource_id, "date": data.date,
        "time_slot": data.time_slot, "user_id": user["_id"]
    })
    if existing:
        raise HTTPException(status_code=400, detail="Bereits auf Warteliste")
    await db.waitlist.insert_one({
        **data.model_dump(),
        "user_id": user["_id"],
        "created_at": datetime.now(timezone.utc),
    })
    return {"ok": True}


@api.get("/waitlist")
async def list_my_waitlist(user: dict = Depends(get_current_user)):
    items = []
    async for w in db.waitlist.find({"user_id": user["_id"]}):
        items.append(doc_out(w))
    return items


# ---------- Favorites ----------
@api.get("/favorites")
async def list_favorites(user: dict = Depends(get_current_user)):
    return [doc_out(f) async for f in db.favorites.find({"user_id": user["_id"]})]


@api.post("/favorites")
async def add_favorite(data: dict, user: dict = Depends(get_current_user)):
    resource_id = data.get("resource_id")
    resource_type = data.get("resource_type")
    if not resource_id or resource_type not in {"desk", "room", "parking"}:
        raise HTTPException(status_code=400, detail="Ungültige Daten")
    await db.favorites.update_one(
        {"user_id": user["_id"], "resource_id": resource_id, "resource_type": resource_type},
        {"$setOnInsert": {
            "user_id": user["_id"], "resource_id": resource_id,
            "resource_type": resource_type, "created_at": datetime.now(timezone.utc)
        }},
        upsert=True,
    )
    return {"ok": True}


@api.delete("/favorites/{fav_id}")
async def delete_favorite(fav_id: str, user: dict = Depends(get_current_user)):
    await db.favorites.delete_one({"_id": ObjectId(fav_id), "user_id": user["_id"]})
    return {"ok": True}


# ---------- Delegations (Freigabefunktion) ----------
@api.get("/delegations")
async def list_delegations(user: dict = Depends(get_current_user)):
    """Returns delegations granted to me (so I can book for others)."""
    items = []
    async for d in db.delegations.find({"to_user_id": user["_id"]}):
        item = doc_out(d)
        from_user = await db.users.find_one({"_id": ObjectId(item["from_user_id"])})
        item["from_user_name"] = from_user["name"] if from_user else "?"
        items.append(item)
    return items


@api.post("/delegations")
async def create_delegation(data: dict, user: dict = Depends(get_current_user)):
    to_email = data.get("to_email")
    if not to_email:
        raise HTTPException(status_code=400, detail="E-Mail erforderlich")
    target = await db.users.find_one({"email": to_email.lower()})
    if not target:
        raise HTTPException(status_code=404, detail="Benutzer nicht gefunden")
    await db.delegations.update_one(
        {"from_user_id": user["_id"], "to_user_id": str(target["_id"])},
        {"$setOnInsert": {
            "from_user_id": user["_id"],
            "to_user_id": str(target["_id"]),
            "created_at": datetime.now(timezone.utc)
        }},
        upsert=True,
    )
    return {"ok": True}


@api.delete("/delegations/{deleg_id}")
async def delete_delegation(deleg_id: str, user: dict = Depends(get_current_user)):
    await db.delegations.delete_one({
        "_id": ObjectId(deleg_id),
        "$or": [{"from_user_id": user["_id"]}, {"to_user_id": user["_id"]}]
    })
    return {"ok": True}


# ---------- Rules ----------
@api.get("/rules")
async def list_rules(_: dict = Depends(get_current_user)):
    return [doc_out(r) async for r in db.rules.find({})]


@api.post("/rules")
async def create_rule(data: RuleIn, _: dict = Depends(require_admin)):
    r = await db.rules.insert_one({**data.model_dump(), "created_at": datetime.now(timezone.utc)})
    return doc_out(await db.rules.find_one({"_id": r.inserted_id}))


@api.delete("/rules/{rule_id}")
async def delete_rule(rule_id: str, _: dict = Depends(require_admin)):
    await db.rules.delete_one({"_id": ObjectId(rule_id)})
    return {"ok": True}


# ---------- QR codes ----------
@api.get("/qr/{resource_type}/{resource_id}")
async def get_qr_code(resource_type: str, resource_id: str, _: dict = Depends(get_current_user)):
    """Returns PNG QR code image. The QR encodes a deep link to book the resource."""
    if resource_type not in {"desk", "room", "parking"}:
        raise HTTPException(status_code=400, detail="Ungültiger Typ")
    # The frontend will handle this route
    link = f"{FRONTEND_URL.rstrip('/')}/qr/{resource_type}/{resource_id}"
    img = qrcode.make(link)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")


@api.post("/qr/scan")
async def qr_scan_book(data: dict, user: dict = Depends(get_current_user)):
    """Spontanbuchung per QR-Scan. Books for today (next free slot for rooms)."""
    resource_type = data.get("resource_type")
    resource_id = data.get("resource_id")
    if resource_type not in {"desk", "room", "parking"} or not resource_id:
        raise HTTPException(status_code=400, detail="Ungültige Scan-Daten")

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    booking_in = BookingIn(
        resource_id=resource_id,
        resource_type=resource_type,
        date=today,
        time_slot=None,
        is_anonymous=False,
    )
    return await create_booking(booking_in, user)


# ---------- Analytics ----------
@api.get("/analytics/overview")
async def analytics_overview(user: dict = Depends(get_current_user)):
    """Auslastungs- und Bedarfsanalyse."""
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    total_desks = await db.desks.count_documents({})
    total_rooms = await db.rooms.count_documents({})
    total_parkings = await db.parkings.count_documents({})
    total_users = await db.users.count_documents({})

    booked_desks_today = await db.bookings.count_documents({"resource_type": "desk", "date": today})
    booked_rooms_today = await db.bookings.count_documents({"resource_type": "room", "date": today})
    booked_parkings_today = await db.bookings.count_documents({"resource_type": "parking", "date": today})

    # Past 14 days usage
    timeline = []
    for i in range(13, -1, -1):
        d = (datetime.now(timezone.utc).date() - timedelta(days=i)).strftime("%Y-%m-%d")
        desks_c = await db.bookings.count_documents({"resource_type": "desk", "date": d})
        rooms_c = await db.bookings.count_documents({"resource_type": "room", "date": d})
        park_c = await db.bookings.count_documents({"resource_type": "parking", "date": d})
        timeline.append({"date": d, "desks": desks_c, "rooms": rooms_c, "parkings": park_c})

    return {
        "totals": {
            "desks": total_desks, "rooms": total_rooms,
            "parkings": total_parkings, "users": total_users
        },
        "today": {
            "desks_booked": booked_desks_today,
            "rooms_booked": booked_rooms_today,
            "parkings_booked": booked_parkings_today,
            "desks_free": max(total_desks - booked_desks_today, 0),
            "rooms_free": max(total_rooms - booked_rooms_today, 0),
            "parkings_free": max(total_parkings - booked_parkings_today, 0),
        },
        "timeline": timeline,
        "licenses": {
            "total": 1400,
            "used": total_users,
            "free": max(1400 - total_users, 0),
        },
    }


@api.get("/analytics/by-property")
async def analytics_by_property(user: dict = Depends(get_current_user)):
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    props = []
    async for p in db.properties.find({}):
        pid = str(p["_id"])
        desks = await db.desks.count_documents({"property_id": pid})
        rooms = await db.rooms.count_documents({"property_id": pid})
        parks = await db.parkings.count_documents({"property_id": pid})
        # Booked today filtered by property
        desk_ids = [str(d["_id"]) async for d in db.desks.find({"property_id": pid}, {"_id": 1})]
        booked_desks = await db.bookings.count_documents({
            "resource_type": "desk", "date": today, "resource_id": {"$in": desk_ids}
        }) if desk_ids else 0
        room_ids = [str(d["_id"]) async for d in db.rooms.find({"property_id": pid}, {"_id": 1})]
        booked_rooms = await db.bookings.count_documents({
            "resource_type": "room", "date": today, "resource_id": {"$in": room_ids}
        }) if room_ids else 0
        park_ids = [str(d["_id"]) async for d in db.parkings.find({"property_id": pid}, {"_id": 1})]
        booked_parks = await db.bookings.count_documents({
            "resource_type": "parking", "date": today, "resource_id": {"$in": park_ids}
        }) if park_ids else 0
        props.append({
            "id": pid, "name": p["name"],
            "desks": desks, "rooms": rooms, "parkings": parks,
            "desks_booked": booked_desks, "rooms_booked": booked_rooms,
            "parkings_booked": booked_parks,
        })
    return props


# ---------- Search ----------
@api.get("/search")
async def search(q: str = Query(..., min_length=1), user: dict = Depends(get_current_user)):
    """Suche nach Anwendern (nicht anonym) und Arbeitsplätzen."""
    regex = {"$regex": q, "$options": "i"}
    users_found = []
    async for u in db.users.find({"$or": [{"name": regex}, {"email": regex}]}).limit(20):
        # Check if user has a non-anonymous booking today
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        booking = await db.bookings.find_one({
            "user_id": str(u["_id"]), "date": today, "is_anonymous": False
        })
        users_found.append({
            "id": str(u["_id"]),
            "name": u["name"],
            "email": u["email"],
            "role": u.get("role", "user"),
            "labels": u.get("labels", []),
            "booking_today": await _enrich_booking(booking) if booking else None,
        })
    desks_found = []
    async for d in db.desks.find({"name": regex}).limit(20):
        desks_found.append(doc_out(d))
    return {"users": users_found, "desks": desks_found}


# ---------- Onsite (Heute vor Ort) ----------
@api.get("/onsite/today")
async def onsite_today(_: dict = Depends(get_current_user)):
    """Live-Übersicht: Welche Funktionsträger sind heute eingebucht?
    Erfüllt LB §1.6 — Beschäftigte mit bestimmten Labels in Notfallsituationen schnell finden.
    Gruppiert nach Liegenschaft → Etage; jede Person mit Labels, Buchung, Anonymitäts-Hinweis.
    """
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Find all desk bookings for today
    desk_bookings = []
    async for b in db.bookings.find({"resource_type": "desk", "date": today}):
        desk_bookings.append(b)

    # Resolve users, desks, floors, properties
    user_ids = list({b["user_id"] for b in desk_bookings if b.get("user_id")})
    desk_ids = list({b["resource_id"] for b in desk_bookings})

    users_by_id = {}
    if user_ids:
        async for u in db.users.find({"_id": {"$in": [ObjectId(x) for x in user_ids]}}):
            users_by_id[str(u["_id"])] = u

    desks_by_id = {}
    if desk_ids:
        async for d in db.desks.find({"_id": {"$in": [ObjectId(x) for x in desk_ids]}}):
            desks_by_id[str(d["_id"])] = d

    properties_by_id = {str(p["_id"]): p async for p in db.properties.find({})}
    floors_by_id = {str(f["_id"]): f async for f in db.floors.find({})}

    # Aggregate: only users with at least one label, grouped by property + floor
    grouped = {}        # prop_id -> {name, floors: {floor_id -> {name, people: []}}}
    label_counts = {}   # label -> count
    total_with_label = 0
    total_onsite = 0

    for b in desk_bookings:
        u = users_by_id.get(b.get("user_id"))
        d = desks_by_id.get(b["resource_id"])
        if not u or not d:
            continue
        total_onsite += 1
        labels = u.get("labels", []) or []
        if not labels:
            continue
        total_with_label += 1
        for lab in labels:
            label_counts[lab] = label_counts.get(lab, 0) + 1

        pid = d["property_id"]
        fid = d["floor_id"]
        prop = properties_by_id.get(pid)
        floor = floors_by_id.get(fid)
        if not prop or not floor:
            continue
        if pid not in grouped:
            grouped[pid] = {"id": pid, "name": prop["name"], "floors": {}}
        if fid not in grouped[pid]["floors"]:
            grouped[pid]["floors"][fid] = {"id": fid, "name": floor["name"], "people": []}
        grouped[pid]["floors"][fid]["people"].append({
            "user_id": str(u["_id"]),
            "name": u["name"],
            "email": u["email"],
            "labels": labels,
            "desk_name": d["name"],
            "is_anonymous": b.get("is_anonymous", False),
            "booking_id": str(b["_id"]),
        })

    # Convert nested dicts to sorted lists
    properties_out = []
    for pid, p in grouped.items():
        floors_list = sorted(p["floors"].values(), key=lambda f: f["name"])
        for f in floors_list:
            f["people"].sort(key=lambda x: x["name"])
        p["floors"] = floors_list
        p["count"] = sum(len(f["people"]) for f in floors_list)
        properties_out.append(p)
    properties_out.sort(key=lambda x: x["name"])

    # Labels collection for color mapping
    labels_meta = {l["name"]: l for l in [doc_out(x) async for x in db.labels.find({})]}

    return {
        "date": today,
        "total_onsite": total_onsite,
        "total_with_label": total_with_label,
        "label_counts": [
            {
                "name": k,
                "count": v,
                "color": labels_meta.get(k, {}).get("color", "#003c7d"),
            }
            for k, v in sorted(label_counts.items(), key=lambda x: -x[1])
        ],
        "properties": properties_out,
    }


app.include_router(api)


@app.get("/")
async def root():
    return {"service": "BfJ Buchungssystem API", "docs": "/docs"}
