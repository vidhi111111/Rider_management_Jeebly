import math
import re
from typing import Dict, Any, Optional, Tuple
from marshmallow import Schema, fields, validate, validates, validates_schema, ValidationError, INCLUDE
from ...common.utils import (
    format_marshmallow_errors,
    validate_person_name,
    validate_general_text,
    validate_country_and_mobile,
    validate_country_postal_code
)
from ..riders.schemas import RiderSchema, serialize_rider

ORDER_STATUSES = [
    "created", "pending", "accepted", "preparing", "ready",
    "out_for_delivery", "delivered", "cancelled",
    "picked_up", "in_transit"
]

TERMINAL_STATUSES = {"delivered", "cancelled", "completed"}

ALLOWED_STATUS_TRANSITIONS = {
    "created": {"accepted", "cancelled"},
    "pending": {"accepted", "cancelled"},
    "accepted": {"picked_up", "cancelled"},
    "picked_up": {"out_for_delivery", "cancelled"},
    "out_for_delivery": {"delivered", "cancelled"},
    "preparing": {"picked_up", "out_for_delivery", "cancelled"},
    "ready": {"out_for_delivery", "cancelled"},
    "in_transit": {"delivered", "cancelled"},
}


class OrderCreateSchema(Schema):
    class Meta:
        unknown = INCLUDE
    customer_name = fields.String(
        required=True,
        error_messages={"required": "Customer name is required."}
    )
    country_code = fields.String(
        load_default="+91"
    )
    mobile = fields.String(
        required=True,
        error_messages={"required": "Customer mobile number is required."}
    )
    pickup = fields.String(
        required=True,
        error_messages={"required": "Pickup location is required."}
    )
    delivery = fields.String(
        required=True,
        error_messages={"required": "Delivery destination is required."}
    )
    item = fields.String(
        required=False,
        allow_none=True,
        load_default=""
    )
    amount = fields.Raw(
        required=True,
        error_messages={"required": "Order amount is required."}
    )
    currency = fields.String(load_default="AED")

    @validates("customer_name")
    def validate_customer_name(self, value, **kwargs):
        valid, err = validate_person_name(value, "Customer name")
        if not valid:
            raise ValidationError(err)
        # Customer name me sirf letters aur spaces allowed hain (no digits / special characters)
        if not re.fullmatch(r"[^\W\d_]+(?: [^\W\d_]+)*", str(value).strip(), flags=re.UNICODE):
            raise ValidationError("Customer name can contain only letters and spaces (no numbers or special characters).")

    @validates("pickup")
    def validate_pickup(self, value, **kwargs):
        valid, err = validate_general_text(value, "Pickup address", required=True, max_len=256)
        if not valid:
            raise ValidationError(err)

    @validates("delivery")
    def validate_delivery(self, value, **kwargs):
        valid, err = validate_general_text(value, "Delivery address", required=True, max_len=256)
        if not valid:
            raise ValidationError(err)

    @validates("item")
    def validate_item(self, value, **kwargs):
        if value is not None and str(value).strip():
            valid, err = validate_general_text(value, "Order item", required=False, max_len=256)
            if not valid:
                raise ValidationError(err)

    @validates("currency")
    def validate_currency(self, value, **kwargs):
        stripped = str(value or "").strip().upper()
        if stripped not in {"AED", "INR"}:
            raise ValidationError("Only AED and INR currencies are supported.")

    @validates_schema(skip_on_field_errors=True)
    def clean_payload(self, data, **kwargs):
        data["customer_name"] = str(data.get("customer_name", "")).strip()
        data["pickup"] = str(data.get("pickup", "")).strip()
        data["delivery"] = str(data.get("delivery", "")).strip()
        data["item"] = str(data.get("item") or "").strip()

        # Optional structured country + postal code validation if provided in payload or embedded in formatted address
        for prefix, addr_field in [("pickup", "pickup"), ("delivery", "delivery")]:
            c_name = data.get(f"{prefix}_country")
            p_code = data.get(f"{prefix}_pincode")
            if c_name is not None and p_code is not None:
                ok_pin, pin_err, _ = validate_country_postal_code(c_name, p_code)
                if not ok_pin:
                    raise ValidationError(pin_err, field_name=addr_field)

        cc = str(data.get("country_code") or "+91").strip() or "+91"
        mobile = str(data.get("mobile") or "").strip()
        valid_mob, mob_err, clean_cc, clean_mob = validate_country_and_mobile(cc, mobile)
        if not valid_mob:
            raise ValidationError(mob_err, field_name="mobile")
        data["country_code"] = clean_cc
        data["mobile"] = clean_mob

        currency = data.get("currency", "AED")
        data["currency"] = str(currency or "AED").strip().upper()

        amount_raw = data.get("amount")
        if amount_raw is not None and str(amount_raw).strip() != "":
            amt_str = str(amount_raw).strip()
            if not re.fullmatch(r"[0-9]+(?:\.[0-9]{1,2})?", amt_str):
                raise ValidationError("Order amount must contain numeric digits only.", field_name="amount")
            try:
                amt = float(amt_str)
                if not math.isfinite(amt) or amt <= 0:
                    raise ValidationError("Amount must be greater than 0.", field_name="amount")
                if amt > 99999999999:
                    raise ValidationError("Order amount cannot exceed 99,999,999,999.", field_name="amount")
                data["amount"] = round(amt, 2)
            except (TypeError, ValueError):
                raise ValidationError("Amount must be a valid positive number.", field_name="amount")
        else:
            raise ValidationError("Order amount is required.", field_name="amount")


class OrderAssignRiderSchema(Schema):
    rider_id = fields.Integer(
        required=True,
        error_messages={"required": "rider_id is required."},
        validate=validate.Range(min=1, error="A valid rider ID is required.")
    )


class OrderStatusUpdateSchema(Schema):
    status = fields.String(
        required=True,
        validate=validate.OneOf(ORDER_STATUSES, error="Invalid order status.")
    )


class OrderSchema(Schema):
    id = fields.Integer(dump_only=True)
    customer_name = fields.String(dump_only=True)
    country_code = fields.String(dump_only=True)
    mobile = fields.String(dump_only=True)
    pickup = fields.String(dump_only=True)
    delivery = fields.String(dump_only=True)
    item = fields.String(dump_only=True)
    amount = fields.Method("get_amount", dump_only=True)
    currency = fields.String(dump_only=True)
    status = fields.Method("get_status", dump_only=True)
    cancelled_at_status = fields.String(dump_only=True)
    created_at = fields.Method("get_created_at", dump_only=True)
    updated_at = fields.Method("get_updated_at", dump_only=True)
    rider_id = fields.Integer(dump_only=True)
    rider = fields.Nested(RiderSchema, dump_only=True)

    def get_status(self, obj) -> str:
        raw_status = str(getattr(obj, "status", "") or "").strip().lower()
        if raw_status == "pending" or not raw_status:
            return "created"
        return raw_status

    def get_amount(self, obj) -> Optional[float]:
        if hasattr(obj, "amount") and obj.amount is not None:
            return float(obj.amount)
        return None

    def get_created_at(self, obj) -> Optional[str]:
        if hasattr(obj, "created_at") and obj.created_at:
            return obj.created_at.isoformat()
        return None

    def get_updated_at(self, obj) -> Optional[str]:
        if hasattr(obj, "updated_at") and obj.updated_at:
            return obj.updated_at.isoformat()
        if hasattr(obj, "created_at") and obj.created_at:
            return obj.created_at.isoformat()
        return None


# Singletons
order_create_schema = OrderCreateSchema()
order_assign_schema = OrderAssignRiderSchema()
order_status_schema = OrderStatusUpdateSchema()
order_schema = OrderSchema()
orders_list_schema = OrderSchema(many=True)


def serialize_order(order) -> Optional[Dict[str, Any]]:
    """Serialize an Order model instance using Marshmallow."""
    if order is None:
        return None
    return order_schema.dump(order)


def validate_order_payload(data: Dict[str, Any], is_update: bool = False, existing_order=None) -> Tuple[bool, Optional[str], Dict[str, Any]]:
    """
    Validate order payload with Marshmallow OrderCreateSchema.
    Maintains exact error signature expected by callers: (is_valid, error_message, cleaned_dict).
    """
    if not isinstance(data, dict):
        return False, "A valid JSON object is required.", {}

    merged = dict(data)
    if is_update and existing_order is not None:
        if "customer_name" not in merged or merged["customer_name"] is None:
            merged["customer_name"] = existing_order.customer_name
        if "country_code" not in merged or merged["country_code"] is None:
            merged["country_code"] = getattr(existing_order, "country_code", "+91") or "+91"
        if "mobile" not in merged or merged["mobile"] is None:
            merged["mobile"] = existing_order.mobile or ""
        if "pickup" not in merged or merged["pickup"] is None:
            merged["pickup"] = existing_order.pickup or ""
        if "delivery" not in merged or merged["delivery"] is None:
            merged["delivery"] = existing_order.delivery or ""
        if "item" not in merged or merged["item"] is None:
            merged["item"] = getattr(existing_order, "item", "") or ""
        if "amount" not in merged or merged["amount"] is None:
            merged["amount"] = existing_order.amount if existing_order.amount is not None else 1.0
        if "currency" not in merged or merged["currency"] is None:
            merged["currency"] = existing_order.currency or "AED"

    try:
        cleaned = order_create_schema.load(merged)
        return True, None, cleaned
    except ValidationError as err:
        formatted = format_marshmallow_errors(err.messages)
        # Return first error string for the simple error_response pattern
        first_error = next(iter(formatted.values())) if formatted else "Validation failed."
        return False, first_error, {}
