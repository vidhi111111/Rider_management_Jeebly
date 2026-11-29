
import os

from flask import Flask, jsonify
from flask_cors import CORS
from flask_migrate import Migrate
from dotenv import load_dotenv

from .extensions import db, bcrypt
from .routes import register_routes
from .swagger import init_swagger
from .config import Config


def create_app(config_class=None) -> Flask:

    app = Flask(__name__)

    if config_class:
        app.config.from_object(config_class)
    else:
        app.config.from_object(Config)

    frontend_url = os.getenv(
        "FRONTEND_URL",
        "http://localhost:4200"
    )
    database_url = os.getenv("DATABASE_URL") or app.config.get("SQLALCHEMY_DATABASE_URI")

    if not database_url:
        raise RuntimeError(
            "DATABASE_URL is missing. Configure it in the "
            "local .env file or Render Environment Variables."
        )

    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://",
            "postgresql+psycopg2://",
            1
        )
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://",
            "postgresql+psycopg2://",
            1
        )

    app.config["SQLALCHEMY_DATABASE_URI"] = database_url
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    # Secret key configuration
    secret_key = os.getenv("SECRET_KEY") or app.config.get("SECRET_KEY")

    if not secret_key:
        raise RuntimeError(
            "SECRET_KEY is missing. Configure it in the "
            "local .env file or Render Environment Variables."
        )

    app.config["SECRET_KEY"] = secret_key

    # CORS configuration for local and deployed frontend
    allowed_origins = list({
        "http://localhost:4200",
        frontend_url
    })

    CORS(
        app,
        resources={
            r"/*": {
                "origins": allowed_origins
            }
        }
    )

    # Initialize extensions
    db.init_app(app)
    bcrypt.init_app(app)
    Migrate(app, db)

    # Register API routes
    register_routes(app)

    # Initialize Swagger UI & Documentation centrally
    init_swagger(app)

    # Error handlers
    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({
            "success": False,
            "message": "Bad request."
        }), 400

    @app.errorhandler(401)
    def unauthorized(error):
        return jsonify({
            "success": False,
            "message": "Unauthorized."
        }), 401

    @app.errorhandler(403)
    def forbidden(error):
        return jsonify({
            "success": False,
            "message": "Forbidden."
        }), 403

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "success": False,
            "message": "Resource not found."
        }), 404

    @app.errorhandler(500)
    def internal_server_error(error):
        db.session.rollback()
        app.logger.exception("Internal server error")

        return jsonify({
            "success": False,
            "message": "Internal server error."
        }), 500

    @app.errorhandler(Exception)
    def handle_exception(error):
        db.session.rollback()
        app.logger.exception("Unhandled application error")

        return jsonify({
            "success": False,
            "message": "An unexpected error occurred."
        }), 500

    from .models import User, Rider, Order

    # DB tables me naye columns (profile_image, country_code, vehicle_number, etc.) auto-migrate karne ke liye safety check
    with app.app_context():
        try:
            from sqlalchemy import inspect, text
            inspector = inspect(db.engine)
            table_names = inspector.get_table_names()
            if "user" in table_names:
                user_cols = [c["name"] for c in inspector.get_columns("user")]
                if "profile_image" not in user_cols:
                    db.session.execute(text('ALTER TABLE "user" ADD COLUMN profile_image TEXT;'))
                    db.session.commit()
                if "country_code" not in user_cols:
                    db.session.execute(text("ALTER TABLE \"user\" ADD COLUMN country_code VARCHAR(10) NOT NULL DEFAULT '+91';"))
                    db.session.commit()
                try:
                    db.session.execute(text('ALTER TABLE "user" ALTER COLUMN name TYPE VARCHAR(128);'))
                    db.session.commit()
                except Exception:
                    db.session.rollback()
            if "rider" in table_names:
                rider_cols = [c["name"] for c in inspector.get_columns("rider")]
                if "profile_image" not in rider_cols:
                    db.session.execute(text('ALTER TABLE "rider" ADD COLUMN profile_image TEXT;'))
                    db.session.commit()
                if "country_code" not in rider_cols:
                    db.session.execute(text("ALTER TABLE \"rider\" ADD COLUMN country_code VARCHAR(10) NOT NULL DEFAULT '+91';"))
                    db.session.commit()
                if "vehicle_number" not in rider_cols:
                    db.session.execute(text('ALTER TABLE "rider" ADD COLUMN vehicle_number VARCHAR(50);'))
                    db.session.commit()
                try:
                    db.session.execute(text('ALTER TABLE "rider" ALTER COLUMN name TYPE VARCHAR(128);'))
                    db.session.commit()
                except Exception:
                    db.session.rollback()
                # Inactive riders ko unavailable aur active riders ko default available set kar rahe hain
                db.session.execute(text("UPDATE \"rider\" SET availability = 'unavailable' WHERE LOWER(status) = 'inactive';"))
                db.session.execute(text("UPDATE \"rider\" SET availability = 'available' WHERE LOWER(status) != 'inactive' AND (availability IS NULL OR LOWER(availability) = 'unavailable');"))
                db.session.commit()
            if "order" in table_names:
                order_cols = [c["name"] for c in inspector.get_columns("order")]
                if "item" not in order_cols:
                    db.session.execute(text('ALTER TABLE "order" ADD COLUMN item VARCHAR(256);'))
                    db.session.commit()
                if "country_code" not in order_cols:
                    db.session.execute(text("ALTER TABLE \"order\" ADD COLUMN country_code VARCHAR(10) NOT NULL DEFAULT '+91';"))
                    db.session.commit()
                if "cancelled_at_status" not in order_cols:
                    db.session.execute(text('ALTER TABLE "order" ADD COLUMN cancelled_at_status VARCHAR(30);'))
                    db.session.commit()
                if "updated_at" not in order_cols:
                    db.session.execute(text('ALTER TABLE "order" ADD COLUMN updated_at TIMESTAMP;'))
                    db.session.commit()
                try:
                    db.session.execute(text('ALTER TABLE "order" ALTER COLUMN customer_name TYPE VARCHAR(128);'))
                    db.session.execute(text('ALTER TABLE "order" ALTER COLUMN pickup TYPE VARCHAR(256);'))
                    db.session.execute(text('ALTER TABLE "order" ALTER COLUMN delivery TYPE VARCHAR(256);'))
                    db.session.execute(text('ALTER TABLE "order" ALTER COLUMN item TYPE VARCHAR(256);'))
                    db.session.commit()
                except Exception:
                    db.session.rollback()
                # Purane 'pending' orders ko 'created' status me update kar dete hain
                db.session.execute(text("UPDATE \"order\" SET status = 'created' WHERE LOWER(status) = 'pending';"))
                db.session.commit()
        except Exception:
            app.logger.warning("Auto-migration schema check skipped or encountered non-critical error.")

    return app
