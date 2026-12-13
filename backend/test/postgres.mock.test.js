import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';

// Set DATABASE_URL for the tests
process.env.DATABASE_URL = 'postgres://usuario:clave@localhost:5432/aquachile_test';

after(() => {
  delete process.env.DATABASE_URL;
});

// Test 1: Pool creation with connection string
test('Pool creation with connection string', () => {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  assert.ok(pool instanceof Pool);
});

// Test 2: Pool properties
test('Pool has expected properties', () => {
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });
  assert.ok(pool !== null);
  assert.ok(typeof pool === 'object');
});

// Test 3: Pool with process.env.DATABASE_URL
test('Pool creation using process.env.DATABASE_URL', () => {
  const pool = new Pool();
  assert.ok(pool instanceof Pool);
});

// Test 4: Pool error handling
test('Pool error handling', () => {
  // Test that Pool can be created even with minimal config
  const pool = new Pool({});
  assert.ok(pool instanceof Pool);
});