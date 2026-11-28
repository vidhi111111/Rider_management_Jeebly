from datetime import datetime, date
from typing import Dict, Any, Tuple
from flask import url_for
from marshmallow import Schema, fields, validate, validates, validates_schema, ValidationError, INCLUDE
from ...common.utils import (
    format_marshmallow_errors,
    validate_person_name,
    validate_country_and_mobile,
    validate_indian_vehicle_number
)

VALID_RIDER_STATUSES = [
    "active", "inactive", "available", "on_order",
    "scheduled_break", "absent"
]

VALID_RIDER_AVAILABILITIES = ["available", "busy", "unavailable"]


class RiderInputSchema(Schema):
    class Meta:
        unknown = INCLUDE
    name = fields.String(
        required=True,
        error_messages={"required": "Name is required (2 to 128 characters)."}
    )
    country_code = fields.String(
        load_default="+91"
    )
    mobile = fields.String(
        required=True,
        error_messages={"required": "Mobile number is required."}
    )
    email = fields.Email(
        required=True,
        error_messages={
            "required": "Enter a valid email address.",
            "invalid": "Enter a valid email address."
        }
    )
    vehicle = fields.String(
        required=True,
        error_messages={"required": "Vehicle is required (maximum 100 characters)."}
    )
    vehicle_number = fields.String(
        required=True,
        error_messages={
            "required": "Vehicle number is required.",
            "null": "Vehicle number is required."
        }
    )
    status = fields.String(
        load_default="active",
        validate=validate.OneOf(VALID_RIDER_STATUSES, error="Invalid rider status.")
    )
    availability = fields.String(
        load_default="available",
        validate=validate.OneOf(VALID_RIDER_AVAILABILITIES, error="Invalid rider availability.")
    )
    date = fields.Date(
        required=True,
        format="%Y-%m-%d",
        error_messages={
            "required": "Date must use YYYY-MM-DD format.",
            "invalid": "Date must use YYYY-MM-DD format."
        }
    )
    remove_photo = fields.Boolean(load_default=False)

    @validates("name")
    def validate_name(self, value, **kwargs):
        valid, err = validate_person_name(value, "Name")
        if not valid:
            raise ValidationError(err)

    @validates("email")
    def validate_email_field(self, value, **kwargs):
        stripped = str(value or "").strip().lower()
        if not stripped or "@" not in stripped or "." not in stripped.split("@")[-1] or len(stripped) > 120:
            raise ValidationError("Enter a valid email address.")

    @validates("vehicle")
    def validate_vehicle(self, value, **kwargs):
        stripped = str(value or "").strip()
        if not stripped or len(stripped) > 100:
            raise ValidationError("Vehicle is required (maximum 100 characters).")

    # Indian vehicle registration format (e.g., UP16AB1234) check karne ke liye
    @validates("vehicle_number")
    def validate_vehicle_number(self, value, **kwargs):
        valid, err, _ = validate_indian_vehicle_number(value, required=True)
        if not valid:
            raise ValidationError(err)

    @validates_schema(skip_on_field_errors=True)
    def normalize_and_validate_availability(self, data, **kwargs):
        cc = str(data.get("country_code") or "+91").strip() or "+91"
        mobile = str(data.get("mobile") or "").strip()
        valid_mob, mob_err, clean_cc, clean_mob = validate_country_and_mobile(cc, mobile)
        if not valid_mob:
            raise ValidationError(mob_err, field_name="mobile")
        data["country_code"] = clean_cc
        data["mobile"] = clean_mob

        status = str(data.get("status", "active")).strip().lower()
        if status == "available":
            status = "active"
        if status in ("inactive", "absent", "scheduled_break"):
            availability = "unavailable"
        else:
            availability = str(data.get("availability", "available")).strip().lower()
            if availability not in {"available", "busy", "unavailable"}:
                availability = "available"
        data["status"] = status
        data["availability"] = availability

        data["name"] = str(data.get("name", "")).strip()
        data["email"] = str(data.get("email", "")).strip().lower()
        data["vehicle"] = str(data.get("vehicle", "")).strip()
        data["vehicle_number"] = str(data.get("vehicle_number") or "").strip().upper()
        data["status"] = status


class RiderSchema(Schema):
    id = fields.Integer(dump_only=True)
    name = fields.String(dump_only=True)
    country_code = fields.String(dump_only=True)
    mobile = fields.String(dump_only=True)
    email = fields.String(dump_only=True)
    vehicle = fields.String(dump_only=True)
    vehicle_number = fields.String(dump_only=True)
    status = fields.String(dump_only=True)
    availability = fields.Method("get_availability", dump_only=True)
    date = fields.Method("get_date", dump_only=True)
    profile_image = fields.Method("get_profile_image", dump_only=True)

    def get_availability(self, obj) -> str:
        status = str(getattr(obj, "status", "") or "").strip().lower()
        if status in ("inactive", "absent", "scheduled_break"):
            return "unavailable"
        avail = getattr(obj, "availability", None)
        val = str(avail or "").strip().lower()
        if val in ("unavailable", "busy"):
            return val
        return "available"

    def get_date(self, obj) -> str:
        if hasattr(obj, "date") and obj.date:
            return obj.date.isoformat()
        return None

    def get_profile_image(self, obj) -> str:
        image = getattr(obj, "profile_image", None)
        if not image:
            return None
        if str(image).startswith(("https://", "http://")):
            return image
        try:
            return url_for("riders.rider_upload", filename=image, _external=True)
        except Exception:
            try:
                return url_for("routes.rider_upload", filename=image, _external=True)
            except Exception:
                return f"/rider-uploads/{image}"


# Singletons
rider_input_schema = RiderInputSchema()
rider_schema = RiderSchema()
riders_list_schema = RiderSchema(many=True)


def serialize_rider(rider) -> Dict[str, Any]:
    """Serialize a Rider instance using Marshmallow."""
    if rider is None:
        return None
    return rider_schema.dump(rider)


def validate_rider_data(data: Dict[str, Any], is_update: bool = False, existing_rider=None) -> Tuple[Dict[str, str], Dict[str, Any]]:
    if not isinstance(data, dict):
        return {"payload": "A valid JSON or form body is required."}, {}

    # Form data se aane wale remove_photo string ko boolean me convert kar rahe hain
    raw_data = dict(data)
    if "remove_photo" in raw_data:
        val = str(raw_data["remove_photo"]).strip().lower()
        raw_data["remove_photo"] = val in ("true", "1", "yes")

    # Status toggle ya partial update ke time agar vehicle_number payload me na ho aur DB me pehle se saved ho toh wahi use kar lete hain
    if is_update and existing_rider is not None:
        incoming_vnum = str(raw_data.get("vehicle_number") or "").strip()
        if not incoming_vnum and getattr(existing_rider, "vehicle_number", None):
            raw_data["vehicle_number"] = existing_rider.vehicle_number

    try:
        cleaned = rider_input_schema.load(raw_data)
        return {}, cleaned
    except ValidationError as err:
        return format_marshmallow_errors(err.messages), {}
