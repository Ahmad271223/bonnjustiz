"""
BfJ Buchungssystem — Tests for new "Heute vor Ort" feature (LB §1.6)
and updated BfJ real-world seed counts (920 desks / 15 rooms / 400 parkings / 1400 licenses).
"""
import os
import pytest
import requests

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@bfj.bund.de"
ADMIN_PASSWORD = "Admin123!"
USER_EMAIL = "user@bfj.bund.de"
USER_PASSWORD = "User123!"


@pytest.fixture(scope="module")
def admin_token():
    r = requests.post(f"{API}/auth/login", json={
        "email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}, timeout=15)
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture(scope="module")
def user_token():
    r = requests.post(f"{API}/auth/login", json={
        "email": USER_EMAIL, "password": USER_PASSWORD}, timeout=15)
    assert r.status_code == 200
    return r.json()["token"]


@pytest.fixture
def admin_h(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture
def user_h(user_token):
    return {"Authorization": f"Bearer {user_token}"}


# ---------- Seed verification: new BfJ counts ----------
class TestSeedCounts:
    def test_analytics_overview_totals(self, admin_h):
        r = requests.get(f"{API}/analytics/overview", headers=admin_h)
        assert r.status_code == 200
        d = r.json()
        assert d["totals"]["desks"] == 920, f"desks={d['totals']['desks']}"
        assert d["totals"]["rooms"] == 15, f"rooms={d['totals']['rooms']}"
        assert d["totals"]["parkings"] == 400, f"parkings={d['totals']['parkings']}"
        assert d["licenses"]["total"] == 1400

    def test_properties_three(self, admin_h):
        r = requests.get(f"{API}/properties", headers=admin_h)
        assert r.status_code == 200
        names = sorted(p["name"] for p in r.json())
        assert "Hauptgebäude" in names
        assert "Nebengebäude A" in names
        assert "Nebengebäude B" in names
        assert len(r.json()) == 3

    def test_desks_per_property(self, admin_h):
        props = requests.get(f"{API}/properties", headers=admin_h).json()
        expected = {"Hauptgebäude": 500, "Nebengebäude A": 240, "Nebengebäude B": 180}
        for p in props:
            r = requests.get(f"{API}/desks", headers=admin_h,
                             params={"property_id": p["id"]})
            assert r.status_code == 200
            assert len(r.json()) == expected[p["name"]], \
                f"{p['name']} desks={len(r.json())} (expected {expected[p['name']]})"

    def test_parkings_per_property(self, admin_h):
        props = requests.get(f"{API}/properties", headers=admin_h).json()
        expected = {"Hauptgebäude": 200, "Nebengebäude A": 120, "Nebengebäude B": 80}
        for p in props:
            r = requests.get(f"{API}/parkings", headers=admin_h,
                             params={"property_id": p["id"]})
            assert r.status_code == 200
            assert len(r.json()) == expected[p["name"]], \
                f"{p['name']} parkings={len(r.json())}"

    def test_rooms_total_15(self, admin_h):
        r = requests.get(f"{API}/rooms", headers=admin_h)
        assert r.status_code == 200
        assert len(r.json()) == 15
        # also verify per-property split (7/4/4)
        props = requests.get(f"{API}/properties", headers=admin_h).json()
        expected = {"Hauptgebäude": 7, "Nebengebäude A": 4, "Nebengebäude B": 4}
        for p in props:
            rr = requests.get(f"{API}/rooms", headers=admin_h,
                              params={"property_id": p["id"]}).json()
            assert len(rr) == expected[p["name"]], f"{p['name']} rooms={len(rr)}"


# ---------- /api/onsite/today ----------
class TestOnsiteToday:
    def test_auth_required(self):
        r = requests.get(f"{API}/onsite/today")
        assert r.status_code == 401

    def test_basic_structure(self, user_h):
        r = requests.get(f"{API}/onsite/today", headers=user_h)
        assert r.status_code == 200
        d = r.json()
        for k in ("date", "total_onsite", "total_with_label",
                  "label_counts", "properties"):
            assert k in d, f"missing key {k}"
        assert d["total_onsite"] >= 8, f"total_onsite={d['total_onsite']}"
        assert d["total_with_label"] >= 8, f"total_with_label={d['total_with_label']}"

    def test_label_counts_sorted_with_colors(self, user_h):
        d = requests.get(f"{API}/onsite/today", headers=user_h).json()
        lc = d["label_counts"]
        assert len(lc) >= 1
        counts = [x["count"] for x in lc]
        assert counts == sorted(counts, reverse=True), "label_counts not desc-sorted"
        for entry in lc:
            assert "name" in entry and "count" in entry and "color" in entry
            assert entry["color"].startswith("#")

    def test_properties_grouping_and_person_shape(self, user_h):
        d = requests.get(f"{API}/onsite/today", headers=user_h).json()
        assert isinstance(d["properties"], list)
        all_people = []
        for prop in d["properties"]:
            assert "id" in prop and "name" in prop and "floors" in prop
            for fl in prop["floors"]:
                assert "id" in fl and "name" in fl and "people" in fl
                for person in fl["people"]:
                    for k in ("user_id", "name", "labels", "desk_name",
                              "is_anonymous", "booking_id"):
                        assert k in person, f"person missing {k}: {person}"
                    assert isinstance(person["labels"], list) and len(person["labels"]) >= 1
                    all_people.append(person)
        # Demo functional users should appear
        demo_emails_lower = {
            "anna.schmidt@bfj.bund.de", "markus.weber@bfj.bund.de",
            "julia.becker@bfj.bund.de", "tobias.lange@bfj.bund.de",
            "sophie.hartmann@bfj.bund.de", "daniel.fischer@bfj.bund.de",
            "lea.krueger@bfj.bund.de", "philipp.wagner@bfj.bund.de",
        }
        found_names = {p["name"] for p in all_people}
        # Names like Anna Schmidt, Markus Weber, etc.
        expected_names = {"Anna Schmidt", "Markus Weber", "Julia Becker",
                          "Tobias Lange", "Sophie Hartmann", "Daniel Fischer",
                          "Lea Krüger", "Philipp Wagner"}
        missing = expected_names - found_names
        assert not missing, f"missing demo users in onsite: {missing}"

    def test_demo_users_under_correct_property(self, user_h, admin_h):
        """Each demo user is assigned by index across [Haupt, NebA, NebB] cycle,
        so each property gets ~2-3 demo users. Just verify each demo user
        appears in some property's grouping."""
        d = requests.get(f"{API}/onsite/today", headers=user_h).json()
        expected = {"Anna Schmidt", "Markus Weber", "Julia Becker",
                    "Tobias Lange", "Sophie Hartmann", "Daniel Fischer",
                    "Lea Krüger", "Philipp Wagner"}
        seen = set()
        for p in d["properties"]:
            for fl in p["floors"]:
                for person in fl["people"]:
                    if person["name"] in expected:
                        seen.add(person["name"])
        assert seen == expected, f"missing: {expected - seen}"

    def test_users_without_label_not_in_groups(self, user_h, admin_h):
        """total_onsite may include label-less bookings; properties grouping
        must only contain people that have labels."""
        d = requests.get(f"{API}/onsite/today", headers=user_h).json()
        people_in_groups = 0
        for p in d["properties"]:
            for fl in p["floors"]:
                for person in fl["people"]:
                    assert len(person["labels"]) > 0
                    people_in_groups += 1
        assert people_in_groups == d["total_with_label"]
        assert d["total_with_label"] <= d["total_onsite"]

    def test_demo_user_login_works(self):
        """Verify Demo123! credentials for seeded functional user."""
        r = requests.post(f"{API}/auth/login", json={
            "email": "anna.schmidt@bfj.bund.de", "password": "Demo123!"})
        assert r.status_code == 200, r.text
        u = r.json()["user"]
        assert u["email"] == "anna.schmidt@bfj.bund.de"
        assert "Ersthelfer/in" in (u.get("labels") or [])
