import re
from typing import Any, Dict, Optional, Tuple
from flask import request

MAX_GENERAL_TEXT_LEN = 256
MAX_NAME_LEN = 128
MIN_NAME_LEN = 2
MIN_PASSWORD_LEN = 8
MAX_PASSWORD_LEN = 128
MAX_NATIONAL_MOBILE_DIGITS = 10

# Sirf India (+91) aur United Arab Emirates (+971) supported hain
COUNTRY_RULES: Dict[str, Dict[str, Any]] = {
    "+91": {"name": "India", "min_len": 10, "max_len": 10},
    "+971": {"name": "United Arab Emirates", "min_len": 9, "max_len": 9},
}

INDIA_MOBILE_RE = re.compile(r"^[6-9][0-9]{9}$")
UAE_MOBILE_RE = re.compile(r"^[1-9][0-9]{8}$")
STRICT_EMAIL_RE = re.compile(
    r"^[A-Za-z0-9](?:[A-Za-z0-9._+-]*[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?\.[A-Za-z]{2,}$"
)


def validate_strict_email(value: Any) -> Tuple[bool, Optional[str], str]:
    raw = str(value or "")
    if not raw.strip():
        return False, "Email is required.", ""
    if re.search(r"\s", raw):
        return False, "Email address must not contain spaces.", raw
    if "=" in raw:
        return False, "Email address cannot contain equal signs (=).", raw
    if "--" in raw:
        return False, "Email address cannot contain consecutive hyphens (--).", raw
    if ".." in raw:
        return False, "Email address cannot contain consecutive dots (..).", raw
    if len(raw) < 5 or len(raw) > 120:
        return False, "Email must be between 5 and 120 characters.", raw
    if not STRICT_EMAIL_RE.fullmatch(raw):
        return False, "Please enter a valid email address.", raw
    return True, None, raw.strip().lower()

# Person name me numbers aur special symbols allow nahi hain, sirf letters (Arabic/English) aur spaces chalenge
INVALID_NAME_CHARS_RE = re.compile(r"[^\w\s]|[0-9_]", flags=re.UNICODE)

# Standard Indian vehicle registration format (jaise UP16AB1234, DL8CAF1234, HR26DK1234, MH12DE1433)
INDIAN_VEHICLE_NUMBER_RE = re.compile(r"^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$")

# Country-wise Postal Code Validation Configuration
COUNTRY_POSTAL_RULES: Dict[str, Dict[str, Any]] = {
    "india": {
        "required": True,
        "regex": re.compile(r"^[1-9][0-9]{5}$"),
        "error": "Please enter a valid 6-digit Indian Pincode (cannot start with 0, e.g., 110001)."
    },
    "usa": {
        "required": True,
        "regex": re.compile(r"^\d{5}(-\d{4})?$"),
        "error": "Please enter a valid US ZIP Code (e.g., 10001 or 10001-1234)."
    },
    "uk": {
        "required": True,
        "regex": re.compile(r"^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$"),
        "error": "Please enter a valid UK Postcode (e.g., SW1A 1AA)."
    },
    "canada": {
        "required": True,
        "regex": re.compile(r"^[A-Z]\d[A-Z]\s?\d[A-Z]\d$"),
        "error": "Please enter a valid Canadian Postal Code (e.g., K1A 0B1)."
    },
    "uae": {
        "required": False,
        "regex": re.compile(r"^[A-Z0-9\s\-]{2,10}$"),
        "error": "Please enter a valid UAE P.O. Box / Postal Code (2–10 alphanumeric characters) or leave blank."
    },
    "egypt": {
        "required": True,
        "regex": re.compile(r"^\d{5}$"),
        "error": "Please enter a valid 5-digit Egyptian Postal Code (e.g., 11511)."
    },
    "saudi arabia": {
        "required": True,
        "regex": re.compile(r"^\d{5}(-\d{4})?$"),
        "error": "Please enter a valid Saudi Postal Code (e.g., 12211 or 12211-4567)."
    }
}


def validate_country_postal_code(country: Any, postal_code: Any) -> Tuple[bool, Optional[str], str]:
    clean_country = str(country or "India").strip().lower()
    rule = COUNTRY_POSTAL_RULES.get(clean_country)
    clean_pin = str(postal_code or "").strip().upper()

    if not rule:
        return True, None, clean_pin

    if not clean_pin:
        if rule["required"]:
            return False, rule["error"], ""
        return True, None, ""

    if not rule["regex"].fullmatch(clean_pin):
        return False, rule["error"], clean_pin

    return True, None, clean_pin


def validate_indian_vehicle_number(value: Any, required: bool = True) -> Tuple[bool, Optional[str], str]:
    raw = str(value or "").strip().upper()
    if not raw:
        if required:
            return False, "Vehicle number is required.", ""
        return True, None, ""
    if len(raw) > 10 or not INDIAN_VEHICLE_NUMBER_RE.fullmatch(raw):
        return False, "Please enter a valid vehicle registration number (e.g., UP16AB1234).", raw
    return True, None, raw


def validate_person_name(value: Any, field_label: str = "Name") -> Tuple[bool, Optional[str]]:
    stripped = str(value or "").strip()
    if not stripped:
        return False, f"{field_label} is required."
    if len(stripped) < MIN_NAME_LEN:
        return False, f"{field_label} must contain at least {MIN_NAME_LEN} characters."
    if len(stripped) > MAX_NAME_LEN:
        return False, f"{field_label} cannot exceed {MAX_NAME_LEN} characters."
    if INVALID_NAME_CHARS_RE.search(stripped):
        return False, f"{field_label} contains invalid characters. Only letters, spaces, hyphens, and apostrophes are allowed."
    return True, None


def validate_general_text(value: Any, field_label: str = "Field", required: bool = True, max_len: int = MAX_GENERAL_TEXT_LEN) -> Tuple[bool, Optional[str]]:
    stripped = str(value or "").strip()
    if required and not stripped:
        return False, f"{field_label} is required."
    if len(stripped) > max_len:
        return False, f"{field_label} cannot exceed {max_len} characters."
    return True, None


def validate_country_and_mobile(country_code: Any, mobile: Any, required: bool = True) -> Tuple[bool, Optional[str], str, str]:
    code = str(country_code or "+91").strip()
    if not code.startswith("+"):
        code = "+" + code
    if code not in COUNTRY_RULES:
        return False, f"Unsupported country calling code '{code}'. Supported codes: {', '.join(COUNTRY_RULES.keys())}.", code, ""

    raw_mobile = str(mobile or "").strip()
    if not raw_mobile:
        if required:
            return False, "Mobile number is required.", code, ""
        return True, None, code, ""

    # Agar mobile number ke aage galti se country code lag kar aaya ho toh usko strip kar dete hain
    if raw_mobile.startswith(code) and len(raw_mobile) > MAX_NATIONAL_MOBILE_DIGITS:
        raw_mobile = raw_mobile[len(code):].strip()

    if not re.fullmatch(r"[0-9]+", raw_mobile):
        return False, "Mobile number must contain digits only (no alphabets, spaces, or special characters).", code, raw_mobile

    if len(raw_mobile) > MAX_NATIONAL_MOBILE_DIGITS:
        return False, f"National mobile number cannot exceed {MAX_NATIONAL_MOBILE_DIGITS} digits (excluding country code).", code, raw_mobile

    if code == "+91":
        if len(raw_mobile) != 10:
            return False, "Indian mobile number must be exactly 10 digits.", code, raw_mobile
        if not INDIA_MOBILE_RE.fullmatch(raw_mobile):
            return False, "Indian mobile number must start with 6, 7, 8, or 9 (10 digits).", code, raw_mobile
        return True, None, code, raw_mobile

    if code == "+971":
        if len(raw_mobile) != 9:
            return False, "UAE mobile number must be exactly 9 digits (excluding +971).", code, raw_mobile
        if not UAE_MOBILE_RE.fullmatch(raw_mobile):
            return False, "UAE mobile number must be 9 digits and cannot start with 0.", code, raw_mobile
        return True, None, code, raw_mobile

    return False, "Only India (+91) and United Arab Emirates (+971) are supported.", code, raw_mobile


def read_request_data() -> Optional[Dict[str, Any]]:
    """
    Extract request data from JSON body or multipart/x-www-form-urlencoded form.
    Returns None if request content is empty or not a valid dictionary.
    """
    if request.is_json:
        data = request.get_json(silent=True)
        return data if isinstance(data, dict) else None

    if request.form:
        return request.form.to_dict()

    return None


def get_user_id() -> Optional[int]:
    """Retrieve the authenticated user's ID attached by auth_required middleware."""
    return getattr(request, "user_id", None)


def format_marshmallow_errors(errors: Dict[str, Any]) -> Dict[str, str]:

    formatted = {}
    for field, message_data in errors.items():
        if isinstance(message_data, list) and len(message_data) > 0:
            first_msg = message_data[0]
            if isinstance(first_msg, dict):
                formatted[field] = str(first_msg)
            else:
                formatted[field] = str(first_msg)
        elif isinstance(message_data, dict):
            # Nested error dict
            sub_errors = format_marshmallow_errors(message_data)
            for sub_field, sub_msg in sub_errors.items():
                formatted[f"{field}.{sub_field}"] = sub_msg
        else:
            formatted[field] = str(message_data)
    return formatted
