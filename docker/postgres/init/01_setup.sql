-- PostgreSQL 18 초기화 스크립트
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- 테스트 DB (e2e 테스트 격리)
SELECT 'CREATE DATABASE silksteel_dev'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'silksteel_dev')\gexec

GRANT ALL PRIVILEGES ON DATABASE silksteel_dev TO silksteel;
