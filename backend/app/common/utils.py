import re
from typing import Any, Dict, Optional, Tuple
from flask import request

MAX_GENERAL_TEXT_LEN = 256
MAX_NAME_LEN = 128
MIN_NAME_LEN = 2
MIN_PASSWORD_LEN = 8
MAX_PASSWORD_LEN = 128
MAX_NATIONAL_MOBILE_DIGITS = 10

COUNTRY_RULES: Dict[str, Dict[str, Any]] = {
    "+91": {"name": "India", "min_len": 10, "max_len": 10},
    "+971": {"name": "UAE", "min_len": 9, "max_len": 10},
    "+20": {"name": "Egypt", "min_len": 10, "max_len": 10},
    "+1": {"name": "USA", "min_len": 10, "max_len": 10},
    "+44": {"name": "UK", "min_len": 10, "max_len": 10},
    "+966": {"name": "Saudi Arabia", "min_len": 9, "max_len": 10},
}

# Person name me numbers aur special symbols allow nahi hain, sirf letters (Arabic/English) aur spaces chalenge
INVALID_NAME_CHARS_RE = re.compile(r"[0-9<>{}\[\]$%^&*=+|\\/?!@#~\";:,_()]+")

# Standard Indian vehicle registration format (jaise UP16AB1234, DL8CAF1234, HR26DK1234, MH12DE1433)
INDIAN_VEHICLE_NUMBER_RE = re.compile(r"^[A-Z]{2}[0-9]{1,2}[A-Z]{1,3}[0-9]{1,4}$")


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

    rule = COUNTRY_RULES[code]
    min_d = rule["min_len"]
    max_d = min(rule["max_len"], MAX_NATIONAL_MOBILE_DIGITS)

    if not (min_d <= len(raw_mobile) <= max_d):
        if min_d == max_d:
            return False, f"Mobile number for {rule['name']} ({code}) must be exactly {max_d} digits.", code, raw_mobile
        return False, f"Mobile number for {rule['name']} ({code}) must be between {min_d} and {max_d} digits.", code, raw_mobile

    return True, None, code, raw_mobile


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
