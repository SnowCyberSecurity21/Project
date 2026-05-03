"""Complete schema: add missing tables and fix nullable constraints.

Revision ID: 002
Revises: 001
Create Date: 2026-04-28

This migration is safe to run on both fresh installs and existing databases.
It uses IF NOT EXISTS checks where possible and guards nullable alteration.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "002"
down_revision: Union[str, None] = "001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _table_exists(bind, table_name: str) -> bool:
    inspector = sa.inspect(bind)
    return table_name in inspector.get_table_names()


def _column_is_nullable(bind, table_name: str, column_name: str) -> bool:
    inspector = sa.inspect(bind)
    for col in inspector.get_columns(table_name):
        if col["name"] == column_name:
            return col.get("nullable", True)
    return True


def upgrade() -> None:
    bind = op.get_bind()

    # ── Fix threats.device_id: must be nullable for scanner-generated threats ──
    if _table_exists(bind, "threats"):
        if not _column_is_nullable(bind, "threats", "device_id"):
            op.alter_column("threats", "device_id", nullable=True)

    # ── scan_runs ─────────────────────────────────────────────────────────────
    if not _table_exists(bind, "scan_runs"):
        # Create enum types if they don't exist
        op.execute("""
            DO $$ BEGIN
                CREATE TYPE scannertype AS ENUM ('domain','phishing','app_store','social','paste');
            EXCEPTION WHEN duplicate_object THEN NULL; END $$;
        """)
        op.execute("""
            DO $$ BEGIN
                CREATE TYPE scanrunstatus AS ENUM ('running','completed','failed');
            EXCEPTION WHEN duplicate_object THEN NULL; END $$;
        """)
        op.create_table(
            "scan_runs",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("scanner_type", sa.Enum("domain", "phishing", "app_store", "social", "paste",
                                              name="scannertype"), nullable=False),
            sa.Column("status", sa.Enum("running", "completed", "failed",
                                        name="scanrunstatus"), nullable=False, server_default="running"),
            sa.Column("started_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
            sa.Column("completed_at", sa.DateTime, nullable=True),
            sa.Column("duration_seconds", sa.Float, nullable=True),
            sa.Column("threats_found", sa.Integer, nullable=False, server_default="0"),
            sa.Column("items_scanned", sa.Integer, nullable=False, server_default="0"),
            sa.Column("errors", postgresql.JSONB, nullable=True),
            sa.Column("details", postgresql.JSONB, nullable=True),
        )

    # ── brand_assets ──────────────────────────────────────────────────────────
    if not _table_exists(bind, "brand_assets"):
        op.execute("""
            DO $$ BEGIN
                CREATE TYPE brandassettype AS ENUM ('domain','app_name','app_package','social_handle','keyword');
            EXCEPTION WHEN duplicate_object THEN NULL; END $$;
        """)
        op.create_table(
            "brand_assets",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("asset_type", sa.Enum("domain", "app_name", "app_package", "social_handle", "keyword",
                                            name="brandassettype"), nullable=False),
            sa.Column("value", sa.String(500), nullable=False),
            sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
            sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
            sa.Column("created_by", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("admin_users.id"), nullable=True),
        )

    # ── scanner_patterns ──────────────────────────────────────────────────────
    if not _table_exists(bind, "scanner_patterns"):
        op.create_table(
            "scanner_patterns",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("pattern_type", sa.String(50), nullable=False),
            sa.Column("regex_pattern", sa.Text, nullable=False),
            sa.Column("description", sa.String(500), nullable=True),
            sa.Column("is_active", sa.Boolean, nullable=False, server_default="true"),
            sa.Column("created_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
            sa.Column("created_by", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("admin_users.id"), nullable=True),
            sa.Column("matches_found", sa.Integer, nullable=False, server_default="0"),
            sa.Column("last_matched_at", sa.DateTime, nullable=True),
        )

    # ── discovered_domains ────────────────────────────────────────────────────
    if not _table_exists(bind, "discovered_domains"):
        op.execute("""
            DO $$ BEGIN
                CREATE TYPE domainstatus AS ENUM ('live','down','blocked','whitelisted');
            EXCEPTION WHEN duplicate_object THEN NULL; END $$;
        """)
        op.execute("""
            DO $$ BEGIN
                CREATE TYPE domainsource AS ENUM ('typosquat','homoglyph','ct_log','urlhaus','manual');
            EXCEPTION WHEN duplicate_object THEN NULL; END $$;
        """)
        op.create_table(
            "discovered_domains",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("domain", sa.String(500), nullable=False, unique=True, index=True),
            sa.Column("status", sa.Enum("live", "down", "blocked", "whitelisted",
                                        name="domainstatus"), nullable=False, server_default="live"),
            sa.Column("source", sa.Enum("typosquat", "homoglyph", "ct_log", "urlhaus", "manual",
                                        name="domainsource"), nullable=False, server_default="typosquat"),
            sa.Column("ip_address", sa.String(45), nullable=True),
            sa.Column("dns_resolved", sa.Boolean, nullable=False, server_default="false"),
            sa.Column("risk_score", sa.Integer, nullable=True),
            sa.Column("matched_brand", sa.String(200), nullable=True),
            sa.Column("matched_pattern", sa.String(500), nullable=True),
            sa.Column("similarity_score", sa.Float, nullable=True),
            sa.Column("ssl_issuer", sa.String(500), nullable=True),
            sa.Column("ssl_issued_at", sa.DateTime, nullable=True),
            sa.Column("first_seen_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
            sa.Column("last_checked_at", sa.DateTime, nullable=False, server_default=sa.func.now()),
            sa.Column("check_count", sa.Integer, nullable=False, server_default="1"),
            sa.Column("threat_id", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("threats.id"), nullable=True),
            sa.Column("notes", sa.Text, nullable=True),
            sa.Column("reviewed_by", postgresql.UUID(as_uuid=True),
                      sa.ForeignKey("admin_users.id"), nullable=True),
            sa.Column("reviewed_at", sa.DateTime, nullable=True),
        )
        op.create_index("idx_discovered_domains_domain", "discovered_domains", ["domain"])

    # ── Add screenshot_key column to threats if missing (schema evolution) ────
    if _table_exists(bind, "threats"):
        inspector = sa.inspect(bind)
        existing_cols = {c["name"] for c in inspector.get_columns("threats")}
        if "screenshot_key" not in existing_cols:
            op.add_column("threats", sa.Column("screenshot_key", sa.String(500), nullable=True))
        if "sender_name" not in existing_cols:
            op.add_column("threats", sa.Column("sender_name", sa.String(255), nullable=True))
        if "source_app" not in existing_cols:
            op.add_column("threats", sa.Column("source_app", sa.String(100), nullable=True))
        if "detected_file_name" not in existing_cols:
            op.add_column("threats", sa.Column("detected_file_name", sa.String(500), nullable=True))
        if "detected_file_type" not in existing_cols:
            op.add_column("threats", sa.Column("detected_file_type", sa.String(200), nullable=True))
        if "detected_url" not in existing_cols:
            op.add_column("threats", sa.Column("detected_url", sa.Text, nullable=True))

    # ── Extend threatsource enum with scanner sources if missing ──────────────
    op.execute("""
        DO $$ BEGIN
            ALTER TYPE threatsource ADD VALUE IF NOT EXISTS 'SCANNER_DOMAIN';
        EXCEPTION WHEN others THEN NULL; END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            ALTER TYPE threatsource ADD VALUE IF NOT EXISTS 'SCANNER_PHISHING';
        EXCEPTION WHEN others THEN NULL; END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            ALTER TYPE threatsource ADD VALUE IF NOT EXISTS 'SCANNER_APP_STORE';
        EXCEPTION WHEN others THEN NULL; END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            ALTER TYPE threatsource ADD VALUE IF NOT EXISTS 'SCANNER_SOCIAL';
        EXCEPTION WHEN others THEN NULL; END $$;
    """)
    op.execute("""
        DO $$ BEGIN
            ALTER TYPE threatsource ADD VALUE IF NOT EXISTS 'SCANNER_PASTE';
        EXCEPTION WHEN others THEN NULL; END $$;
    """)


def downgrade() -> None:
    bind = op.get_bind()
    if _table_exists(bind, "discovered_domains"):
        op.drop_table("discovered_domains")
    if _table_exists(bind, "scanner_patterns"):
        op.drop_table("scanner_patterns")
    if _table_exists(bind, "brand_assets"):
        op.drop_table("brand_assets")
    if _table_exists(bind, "scan_runs"):
        op.drop_table("scan_runs")
    # Revert device_id to NOT NULL only if no NULL values exist (safe guard)
    op.execute("""
        DO $$ BEGIN
            IF NOT EXISTS (SELECT 1 FROM threats WHERE device_id IS NULL) THEN
                ALTER TABLE threats ALTER COLUMN device_id SET NOT NULL;
            END IF;
        END $$;
    """)
