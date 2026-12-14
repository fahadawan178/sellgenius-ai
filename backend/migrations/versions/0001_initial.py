"""Initial migration: create all SellGenius AI tables from model metadata.

Revision ID: 0001_initial
Revises:
Create Date: 2026-12-14
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from alembic import op  # noqa: E402

from app.core.database import Base  # noqa: E402
import app.models  # noqa: E402,F401

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
