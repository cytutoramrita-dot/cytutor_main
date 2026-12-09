-- ============================================================
-- COMMUNITY FEATURE MIGRATION
-- Run this after your existing schema.sql
-- ============================================================

-- Communities table
-- Each row is one community/group
CREATE TABLE IF NOT EXISTS communities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,  -- original founder
    leader_id UUID REFERENCES users(id) ON DELETE SET NULL,   -- current leader (can be transferred)
    avatar TEXT,                                               -- optional group image/emoji
    is_public BOOLEAN DEFAULT TRUE,                            -- public = visible to all; false = invite only
    max_members INTEGER DEFAULT 50,
    avg_score DECIMAL(10,2) DEFAULT 0.00,                     -- auto-updated by trigger or service
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Community members table
-- Tracks who is in which community and their status
CREATE TABLE IF NOT EXISTS community_members (
    community_id UUID REFERENCES communities(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) CHECK (role IN ('leader', 'member')) DEFAULT 'member',
    status VARCHAR(20) CHECK (status IN ('pending', 'approved', 'rejected', 'left')) DEFAULT 'pending',
    -- 'pending'  = join request sent, waiting for leader approval
    -- 'approved' = active member
    -- 'rejected' = leader rejected the request
    -- 'left'     = member left voluntarily
    community_score INTEGER DEFAULT 0,   -- this member's score within this community (sum of challenge points solved while a member)
    joined_at TIMESTAMP,                 -- set when status becomes 'approved'
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (community_id, user_id)
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_communities_leader ON communities(leader_id);
CREATE INDEX IF NOT EXISTS idx_communities_created_by ON communities(created_by);
CREATE INDEX IF NOT EXISTS idx_community_members_user ON community_members(user_id);
CREATE INDEX IF NOT EXISTS idx_community_members_status ON community_members(community_id, status);
CREATE INDEX IF NOT EXISTS idx_community_members_score ON community_members(community_id, community_score DESC);
