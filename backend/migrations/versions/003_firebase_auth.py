"""Add Firebase UID and phone verification tracking to users table

Revision ID: 003_firebase_auth
Revises: 002_phone_auth
Create Date: 2026-10-13 21:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = '003_firebase_auth'
down_revision: Union[str, None] = '002_phone_auth'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add firebase_uid, is_phone_verified, last_login_at columns to users table
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('firebase_uid', sa.String(length=128), nullable=True))
        batch_op.add_column(sa.Column('is_phone_verified', sa.Boolean(), server_default='0', nullable=False))
        batch_op.add_column(sa.Column('last_login_at', sa.DateTime(), nullable=True))
        batch_op.create_index('ix_users_firebase_uid', ['firebase_uid'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_index('ix_users_firebase_uid')
        batch_op.drop_column('last_login_at')
        batch_op.drop_column('is_phone_verified')
        batch_op.drop_column('firebase_uid')

