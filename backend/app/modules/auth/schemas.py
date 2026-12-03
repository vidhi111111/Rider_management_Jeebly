from marshmallow import Schema, fields, validates, validates_schema, ValidationError, INCLUDE
from ...common.utils import (
    format_marshmallow_errors,
    validate_person_name,
    validate_country_and_mobile,
    validate_strict_email
)


class RegisterSchema(Schema):
    class Meta:
        unknown = INCLUDE
    name = fields.String(
        required=True,
        error_messages={"required": "Name is required."}
    )
    email = fields.Email(
        required=True,
        error_messages={
            "required": "Email is required.",
            "invalid": "Please provide a valid email address."
        }
    )
    country_code = fields.String(
        required=False,
        allow_none=True,
        load_default="+91"
    )
    mobile = fields.String(
        required=False,
        allow_none=True
    )
    password = fields.String(
        required=True,
        error_messages={"required": "Password is required."}
    )

    @validates("name")
    def validate_name(self, value, **kwargs):
        valid, err = validate_person_name(value, "Name")
        if not valid:
            raise ValidationError(err)

    @validates("email")
    def validate_email_field(self, value, **kwargs):
        ok, err, _ = validate_strict_email(value)
        if not ok:
            raise ValidationError(err)

    @validates("password")
    def validate_password(self, value, **kwargs):
        if not value:
            raise ValidationError("Password is required.")
        if any(ch.isspace() for ch in str(value)):
            raise ValidationError("Password must not contain spaces.")
        if len(value) < 8:
            raise ValidationError("Password must contain at least 8 characters.")
        if len(value) > 128:
            raise ValidationError("Password cannot exceed 128 characters.")

    @validates_schema(skip_on_field_errors=True)
    def validate_mobile_with_country(self, data, **kwargs):
        mobile = str(data.get("mobile") or "").strip()
        cc = str(data.get("country_code") or "+91").strip() or "+91"
        data["country_code"] = cc
        if mobile:
            valid, err, clean_cc, clean_mob = validate_country_and_mobile(cc, mobile)
            if not valid:
                raise ValidationError(err, field_name="mobile")
            data["country_code"] = clean_cc
            data["mobile"] = clean_mob


class LoginSchema(Schema):
    email = fields.Email(
        required=True,
        error_messages={
            "required": "Email is required.",
            "invalid": "Please provide a valid email address."
        }
    )
    password = fields.String(
        required=True,
        error_messages={"required": "Password is required."}
    )

    @validates("email")
    def validate_email_field(self, value, **kwargs):
        ok, err, _ = validate_strict_email(value)
        if not ok:
            raise ValidationError(err)

    @validates("password")
    def validate_password(self, value, **kwargs):
        if not value:
            raise ValidationError("Password is required.")
        if any(ch.isspace() for ch in str(value)):
            raise ValidationError("Password must not contain spaces.")


class UserSchema(Schema):
    id = fields.Integer(dump_only=True)
    name = fields.String(dump_only=True)
    email = fields.String(dump_only=True)
    country_code = fields.String(dump_only=True)
    mobile = fields.String(dump_only=True)


# Singletons
register_schema = RegisterSchema()
login_schema = LoginSchema()
user_schema = UserSchema()


def validate_registration_payload(data: dict) -> dict:
    """Validate registration payload using RegisterSchema and return formatted errors."""
    if not isinstance(data, dict):
        return {"payload": "A valid JSON object is required."}
    try:
        register_schema.load(data)
        return {}
    except ValidationError as err:
        return format_marshmallow_errors(err.messages)


def serialize_user(user) -> dict:
    """Serialize a User model instance using Marshmallow."""
    if user is None:
        return {}
    return user_schema.dump(user)
