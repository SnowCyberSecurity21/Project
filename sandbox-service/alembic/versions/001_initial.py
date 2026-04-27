"""Initial schema: jobs, analysis_results, intel_cache

Revision ID: 001
Revises:
Create Date: 2026-04-26
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "jobs",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="QUEUED"),
        sa.Column("artifact_kind", sa.String(30), nullable=True),
        sa.Column("threat_level", sa.String(20), nullable=True),
        sa.Column("url", sa.Text, nullable=True),
        sa.Column("file_name", sa.String(512), nullable=True),
        sa.Column("file_sha256", sa.String(64), nullable=True),
        sa.Column("file_size", sa.Integer, nullable=True),
        sa.Column("mime_type", sa.String(128), nullable=True),
        sa.Column("storage_key", sa.String(512), nullable=True),
        sa.Column("timeout", sa.Integer, nullable=False, server_default="300"),
        sa.Column("tags", sa.Text, nullable=True),
        sa.Column("callback_url", sa.Text, nullable=True),
        sa.Column("options_json", sa.Text, nullable=True),
        sa.Column("submitted_by", sa.String(256), nullable=True),
        sa.Column("error", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_jobs_status", "jobs", ["status"])
    op.create_index("ix_jobs_file_sha256", "jobs", ["file_sha256"])
    op.create_index("ix_jobs_created", "jobs", ["created_at"])
    op.create_index("ix_jobs_submitted_by_created", "jobs", ["submitted_by", "created_at"])

    op.create_table(
        "analysis_results",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("job_id", sa.String(36), nullable=False, unique=True),
        sa.Column("result_json", sa.Text, nullable=False),
        sa.Column("threat_level", sa.String(20), nullable=True),
        sa.Column("score", sa.Float, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_results_job_id", "analysis_results", ["job_id"])

    op.create_table(
        "intel_cache",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("source", sa.String(50), nullable=False),
        sa.Column("lookup_key", sa.String(512), nullable=False),
        sa.Column("response_json", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_intel_cache_source_key", "intel_cache", ["source", "lookup_key"])


def downgrade() -> None:
    op.drop_table("intel_cache")
    op.drop_table("analysis_results")
    op.drop_table("jobs")
