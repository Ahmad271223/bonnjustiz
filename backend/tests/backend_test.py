"""
BfJ Buchungssystem - Backend integration tests
Covers: Auth, Properties/Floors/Desks/Rooms/Parkings, Bookings, Favorites,
Waitlist, Labels, Search, Analytics, QR codes, Role-based access.
"""
import os
from datetime import datetime, timezone, timedelta

import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@bfj.bund.de"
ADMIN_PASSWORD = "Admin123!"
USER_EMAIL = "user@bfj.bund.de"
USER_PASSWORD = "User123!"


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(f"{API}/auth/login",
                      json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
                      timeout=15)
    assert r.status_code == 200, f"admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["user"]["role"] == "admin"
    return data["token"]


@pytest.fixture(scope="session")
def user_token():
    r = requests.post(f"{API}/auth/login",
                      json={"email": USER_EMAIL, "password": USER_PASSWORD},
                      timeout=15)
    assert r.status_code == 200, f"user login failed: {r.text}"
    return r.json()["token"]


@pytest.fixture
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def user_headers(user_token):
    return {"Authorization": f"Bearer {user_token}"}


def _today():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _tomorrow():
    return (datetime.now(timezone.utc).date() + timedelta(days=1)).strftime("%Y-%m-%d")


# ---------- Health ----------
def test_health():
    r = requests.get(f"{API}/health", timeout=10)
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


# ---------- Auth ----------
class TestAuth:
    def test_login_admin(self, admin_token):
        assert isinstance(admin_token, str) and len(admin_token) > 20

    def test_login_invalid(self):
        r = requests.post(f"{API}/auth/login",
                          json={"email": ADMIN_EMAIL, "password": "wrong"})
        assert r.status_code == 401

    def test_me_admin(self, admin_headers):
        r = requests.get(f"{API}/auth/me", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == ADMIN_EMAIL and body["role"] == "admin"
        assert "password_hash" not in body
        assert "_id" not in body

    def test_me_no_token(self):
        r = requests.get(f"{API}/auth/me")
        assert r.status_code == 401

    def test_register_new_user(self):
        rnd = datetime.now().strftime("%Y%m%d%H%M%S%f")
        email = f"TEST_reg_{rnd}@bfj.bund.de"
        r = requests.post(f"{API}/auth/register", json={
            "email": email, "password": "Test123!", "name": "TEST Register"
        })
        assert r.status_code == 200, r.text
        body = r.json()
        assert "token" in body and body["user"]["email"] == email.lower()
        # cleanup via admin
        admin_r = requests.post(f"{API}/auth/login",
                                json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        admin_tok = admin_r.json()["token"]
        requests.delete(f"{API}/users/{body['user']['id']}",
                        headers={"Authorization": f"Bearer {admin_tok}"})


# ---------- Properties/Floors/Resources ----------
class TestSeededResources:
    def test_properties_seeded(self, admin_headers):
        r = requests.get(f"{API}/properties", headers=admin_headers)
        assert r.status_code == 200
        props = r.json()
        assert len(props) >= 3
        for p in props:
            assert "id" in p and "_id" not in p and "name" in p

    def test_floors_filtered(self, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        pid = props[0]["id"]
        r = requests.get(f"{API}/floors", headers=admin_headers,
                         params={"property_id": pid})
        assert r.status_code == 200
        floors = r.json()
        # Hauptgebäude=5 floors, NebA=4, NebB=3 in updated BfJ seed
        assert len(floors) in (3, 4, 5)
        assert all(f["property_id"] == pid for f in floors)

    def test_desks_filtered(self, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        pid = props[0]["id"]
        floors = requests.get(f"{API}/floors", headers=admin_headers,
                              params={"property_id": pid}).json()
        fid = floors[0]["id"]
        r = requests.get(f"{API}/desks", headers=admin_headers,
                         params={"property_id": pid, "floor_id": fid})
        assert r.status_code == 200
        desks = r.json()
        assert len(desks) >= 1
        assert all(d["floor_id"] == fid for d in desks)

    def test_rooms_seeded(self, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        pid = props[0]["id"]
        r = requests.get(f"{API}/rooms", headers=admin_headers,
                        params={"property_id": pid})
        assert r.status_code == 200 and len(r.json()) >= 1

    def test_parkings_seeded(self, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        pid = props[0]["id"]
        r = requests.get(f"{API}/parkings", headers=admin_headers,
                        params={"property_id": pid})
        assert r.status_code == 200 and len(r.json()) >= 1


# ---------- Bookings ----------
@pytest.fixture
def desk_for_booking(admin_headers):
    props = requests.get(f"{API}/properties", headers=admin_headers).json()
    desks = requests.get(f"{API}/desks", headers=admin_headers,
                         params={"property_id": props[0]["id"]}).json()
    return desks[0]


class TestBookings:
    def test_create_desk_booking_and_conflict(self, user_headers, admin_headers, desk_for_booking):
        # Cleanup any pre-existing
        existing = requests.get(f"{API}/bookings", headers=user_headers,
                                params={"date": _tomorrow()}).json()
        for b in existing:
            if b["resource_id"] == desk_for_booking["id"]:
                requests.delete(f"{API}/bookings/{b['id']}", headers=admin_headers)

        payload = {
            "resource_id": desk_for_booking["id"],
            "resource_type": "desk",
            "date": _tomorrow(),
            "is_anonymous": False,
        }
        r = requests.post(f"{API}/bookings", json=payload, headers=user_headers)
        assert r.status_code == 200, r.text
        b = r.json()
        assert b["resource_id"] == desk_for_booking["id"]
        assert b["resource_name"] == desk_for_booking["name"]
        assert "user_name" in b
        booking_id = b["id"]

        # Conflict
        r2 = requests.post(f"{API}/bookings", json=payload, headers=user_headers)
        assert r2.status_code == 409

        # GET verifies persistence
        r3 = requests.get(f"{API}/bookings", headers=user_headers,
                          params={"date": _tomorrow()})
        assert r3.status_code == 200
        assert any(x["id"] == booking_id for x in r3.json())

        # Cancel
        r4 = requests.delete(f"{API}/bookings/{booking_id}", headers=user_headers)
        assert r4.status_code == 200

        # Verify removed
        r5 = requests.get(f"{API}/bookings", headers=user_headers,
                          params={"date": _tomorrow()})
        assert not any(x["id"] == booking_id for x in r5.json())

    def test_room_booking_with_timeslot(self, user_headers, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        rooms = requests.get(f"{API}/rooms", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        room = rooms[0]
        date = _tomorrow()
        slot = "10-11"

        # cleanup
        for b in requests.get(f"{API}/bookings", headers=admin_headers,
                              params={"date": date}).json():
            if b["resource_id"] == room["id"] and b.get("time_slot") == slot:
                requests.delete(f"{API}/bookings/{b['id']}", headers=admin_headers)

        payload = {"resource_id": room["id"], "resource_type": "room",
                   "date": date, "time_slot": slot, "is_anonymous": False}
        r = requests.post(f"{API}/bookings", json=payload, headers=user_headers)
        assert r.status_code == 200, r.text
        bid = r.json()["id"]

        # second user (admin) tries same slot -> 409
        r2 = requests.post(f"{API}/bookings", json=payload, headers=admin_headers)
        assert r2.status_code == 409

        # admin can cancel any
        requests.delete(f"{API}/bookings/{bid}", headers=admin_headers)

    def test_on_behalf_of_without_delegation_forbidden(self, user_headers, admin_headers, desk_for_booking):
        # Admin's user_id
        admin_me = requests.get(f"{API}/auth/me", headers=admin_headers).json()
        payload = {
            "resource_id": desk_for_booking["id"],
            "resource_type": "desk",
            "date": _tomorrow(),
            "on_behalf_of": admin_me["id"],
        }
        r = requests.post(f"{API}/bookings", json=payload, headers=user_headers)
        assert r.status_code == 403

    def test_admin_can_book_for_anyone(self, admin_headers, user_headers, desk_for_booking):
        user_me = requests.get(f"{API}/auth/me", headers=user_headers).json()
        date = (datetime.now(timezone.utc).date() + timedelta(days=2)).strftime("%Y-%m-%d")
        # Find a different desk to avoid conflict
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        target_desk = desks[5]
        payload = {
            "resource_id": target_desk["id"],
            "resource_type": "desk",
            "date": date,
            "on_behalf_of": user_me["id"],
        }
        r = requests.post(f"{API}/bookings", json=payload, headers=admin_headers)
        assert r.status_code == 200, r.text
        assert r.json()["user_id"] == user_me["id"]
        requests.delete(f"{API}/bookings/{r.json()['id']}", headers=admin_headers)

    def test_anonymous_hides_user_for_others(self, user_headers, admin_headers, desk_for_booking):
        date = (datetime.now(timezone.utc).date() + timedelta(days=3)).strftime("%Y-%m-%d")
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        target = desks[10]
        # cleanup
        for b in requests.get(f"{API}/bookings", headers=admin_headers,
                              params={"date": date}).json():
            if b["resource_id"] == target["id"]:
                requests.delete(f"{API}/bookings/{b['id']}", headers=admin_headers)

        # Create another user (not admin) to check non-owner view
        rnd = datetime.now().strftime("%H%M%S%f")
        reg = requests.post(f"{API}/auth/register", json={
            "email": f"TEST_anon_{rnd}@bfj.bund.de",
            "password": "Test123!", "name": "TEST Anon Viewer",
        }).json()
        viewer_token = reg["token"]
        viewer_id = reg["user"]["id"]

        payload = {"resource_id": target["id"], "resource_type": "desk",
                   "date": date, "is_anonymous": True}
        r = requests.post(f"{API}/bookings", json=payload, headers=user_headers)
        assert r.status_code == 200, r.text
        bid = r.json()["id"]

        # Viewer (regular user, not owner, not admin) should see Anonym
        v = requests.get(f"{API}/bookings", headers={"Authorization": f"Bearer {viewer_token}"},
                         params={"date": date}).json()
        match = next((x for x in v if x["id"] == bid), None)
        assert match is not None
        assert match["user_name"] == "Anonym"
        assert match["user_id"] is None

        # Admin should still see real user_name
        a = requests.get(f"{API}/bookings", headers=admin_headers,
                        params={"date": date}).json()
        match_admin = next((x for x in a if x["id"] == bid), None)
        assert match_admin and match_admin["user_name"] != "Anonym"

        # cleanup
        requests.delete(f"{API}/bookings/{bid}", headers=admin_headers)
        requests.delete(f"{API}/users/{viewer_id}", headers=admin_headers)


# ---------- Favorites ----------
class TestFavorites:
    def test_add_list_delete(self, user_headers, admin_headers):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        rid = desks[2]["id"]
        r = requests.post(f"{API}/favorites", json={
            "resource_id": rid, "resource_type": "desk"
        }, headers=user_headers)
        assert r.status_code == 200

        favs = requests.get(f"{API}/favorites", headers=user_headers).json()
        match = next((f for f in favs if f["resource_id"] == rid), None)
        assert match is not None
        fid = match["id"]
        r2 = requests.delete(f"{API}/favorites/{fid}", headers=user_headers)
        assert r2.status_code == 200
        favs2 = requests.get(f"{API}/favorites", headers=user_headers).json()
        assert not any(f["id"] == fid for f in favs2)


# ---------- Waitlist promotion ----------
class TestWaitlist:
    def test_waitlist_promotes_on_cancel(self, user_headers, admin_headers):
        # Admin books -> user joins waitlist -> admin cancels -> user becomes active booking
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        target = desks[15]
        date = (datetime.now(timezone.utc).date() + timedelta(days=4)).strftime("%Y-%m-%d")
        # cleanup
        for b in requests.get(f"{API}/bookings", headers=admin_headers,
                              params={"date": date}).json():
            if b["resource_id"] == target["id"]:
                requests.delete(f"{API}/bookings/{b['id']}", headers=admin_headers)

        admin_book = requests.post(f"{API}/bookings", headers=admin_headers, json={
            "resource_id": target["id"], "resource_type": "desk", "date": date
        })
        assert admin_book.status_code == 200, admin_book.text
        adm_bid = admin_book.json()["id"]

        wl = requests.post(f"{API}/waitlist", headers=user_headers, json={
            "resource_id": target["id"], "resource_type": "desk", "date": date
        })
        assert wl.status_code == 200

        # cancel admin's booking
        requests.delete(f"{API}/bookings/{adm_bid}", headers=admin_headers)

        # user should now have an active booking
        user_books = requests.get(f"{API}/bookings", headers=user_headers,
                                  params={"date": date}).json()
        promoted = next((b for b in user_books if b["resource_id"] == target["id"]), None)
        assert promoted is not None, "Waitlist entry was not promoted"
        assert promoted.get("from_waitlist") is True

        # cleanup
        requests.delete(f"{API}/bookings/{promoted['id']}", headers=admin_headers)


# ---------- Labels role enforcement ----------
class TestLabels:
    def test_create_label_admin_only(self, admin_headers, user_headers):
        # non-admin
        r = requests.post(f"{API}/labels", headers=user_headers,
                          json={"name": "TEST_Forbidden", "color": "#000"})
        assert r.status_code == 403

        r2 = requests.post(f"{API}/labels", headers=admin_headers,
                           json={"name": "TEST_Label", "color": "#123456"})
        assert r2.status_code == 200
        lid = r2.json()["id"]

        labels = requests.get(f"{API}/labels", headers=user_headers).json()
        assert any(l["id"] == lid for l in labels)

        # cleanup
        requests.delete(f"{API}/labels/{lid}", headers=admin_headers)


# ---------- User update ----------
class TestUserUpdate:
    def test_admin_updates_user_labels(self, admin_headers):
        # find non-admin user
        users = requests.get(f"{API}/users", headers=admin_headers).json()
        target = next(u for u in users if u["email"] == USER_EMAIL)
        r = requests.patch(f"{API}/users/{target['id']}", headers=admin_headers,
                           json={"labels": ["Ersthelferin", "Brandschutz"]})
        assert r.status_code == 200
        assert set(r.json()["labels"]) == {"Ersthelferin", "Brandschutz"}


# ---------- Search ----------
class TestSearch:
    def test_search_admin(self, admin_headers):
        r = requests.get(f"{API}/search", headers=admin_headers, params={"q": "admin"})
        assert r.status_code == 200
        body = r.json()
        assert "users" in body and "desks" in body
        assert any("admin" in u["email"].lower() for u in body["users"])


# ---------- Analytics ----------
class TestAnalytics:
    def test_overview(self, admin_headers):
        r = requests.get(f"{API}/analytics/overview", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        for k in ["totals", "today", "timeline", "licenses"]:
            assert k in body
        assert len(body["timeline"]) == 14
        assert body["licenses"]["total"] == 1400
        assert body["totals"]["desks"] >= 30

    def test_by_property(self, admin_headers):
        r = requests.get(f"{API}/analytics/by-property", headers=admin_headers)
        assert r.status_code == 200
        body = r.json()
        assert len(body) >= 3
        for p in body:
            assert "desks" in p and "rooms" in p and "parkings" in p


# ---------- QR ----------
class TestQR:
    def test_qr_image(self, admin_headers, user_token):
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        did = desks[0]["id"]
        # via query token (used by <img>)
        r = requests.get(f"{API}/qr/desk/{did}", params={"token": user_token})
        assert r.status_code == 200
        assert r.headers["content-type"] == "image/png"
        assert len(r.content) > 100

    def test_qr_scan_books_today(self, admin_headers, user_headers):
        # use a fresh desk to avoid conflict
        props = requests.get(f"{API}/properties", headers=admin_headers).json()
        desks = requests.get(f"{API}/desks", headers=admin_headers,
                             params={"property_id": props[0]["id"]}).json()
        target = desks[25]
        # cleanup
        for b in requests.get(f"{API}/bookings", headers=admin_headers,
                              params={"date": _today()}).json():
            if b["resource_id"] == target["id"]:
                requests.delete(f"{API}/bookings/{b['id']}", headers=admin_headers)
        r = requests.post(f"{API}/qr/scan", headers=user_headers, json={
            "resource_id": target["id"], "resource_type": "desk"
        })
        assert r.status_code == 200, r.text
        assert r.json()["resource_id"] == target["id"]
        requests.delete(f"{API}/bookings/{r.json()['id']}", headers=admin_headers)
