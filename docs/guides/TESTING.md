# Testing Guide for PocketPoppins

## Overview

This project uses **Vitest** as the testing framework, with comprehensive test coverage for critical business logic and utilities.

## Test Structure

```
parentlog/
├── apps/
│   ├── web/
│   │   ├── lib/
│   │   │   ├── auth.test.ts              # Auth utilities tests
│   │   │   └── worker-client.test.ts     # Worker API client tests
│   │   ├── __mocks__/
│   │   │   └── supabase.ts               # Supabase mocks
│   │   ├── vitest.config.ts              # Web test configuration
│   │   └── vitest.setup.ts               # Web test setup
│   │
│   └── worker/
│       ├── src/lib/
│       │   ├── phone-validator.test.ts         # Phone validation tests
│       │   └── database-auth-state.test.ts     # Auth state management tests
│       ├── __mocks__/
│       │   ├── supabase.ts                     # Supabase mocks
│       │   └── baileys.ts                      # Baileys WhatsApp mocks
│       ├── vitest.config.ts                    # Worker test configuration
│       └── vitest.setup.ts                     # Worker test setup
│
└── vitest.config.ts                       # Root workspace configuration
```

## Running Tests

### Run all tests (both web and worker)
```bash
pnpm test
```

### Run tests for specific workspace
```bash
# Web app tests
cd apps/web && pnpm test

# Worker tests
cd apps/worker && pnpm test
```

### Watch mode (re-run on file changes)
```bash
# All workspaces
pnpm test:watch

# Specific workspace
cd apps/web && pnpm test:watch
cd apps/worker && pnpm test:watch
```

### Test UI (interactive browser interface)
```bash
pnpm test:ui
```

### Coverage reports
```bash
pnpm test:coverage
```

## Pre-Commit Hooks

Tests automatically run before every commit to prevent broken code from entering the git history.

### How It Works

When you run `git commit`, the pre-commit hook automatically:
1. Runs `pnpm test` (all 69 tests)
2. If tests pass → commit proceeds normally
3. If tests fail → commit is blocked with error message

**Example output:**
```bash
$ git commit -m "Add new feature"
🧪 Running tests before commit...

✓ Worker: 49 tests passing
✓ Web: 20 tests passing

✅ All tests passed! Proceeding with commit...
[main abc1234] Add new feature
```

### Bypassing the Hook (Emergencies Only)

If you need to commit without running tests (e.g., work-in-progress commits):

```bash
git commit --no-verify -m "WIP: incomplete feature"
```

**⚠️ Warning**: Use `--no-verify` sparingly. Skipping tests can introduce bugs into your git history.

### How It Was Set Up

The pre-commit hook is located at `.git/hooks/pre-commit` (not committed to repo).

If you clone this repo on another machine, you'll need to recreate the hook:
```bash
# Copy the hook script
cat > .git/hooks/pre-commit << 'EOF'
#!/bin/sh
echo "🧪 Running tests before commit..."
pnpm test
if [ $? -ne 0 ]; then
  echo ""
  echo "❌ Tests failed! Commit aborted."
  echo "💡 To skip tests and commit anyway: git commit --no-verify"
  exit 1
fi
echo ""
echo "✅ All tests passed! Proceeding with commit..."
EOF

# Make it executable
chmod +x .git/hooks/pre-commit
```

### Upgrading to Husky (Optional)

For team development, consider using Husky to share hooks via git:

```bash
# Install Husky
pnpm add -D husky

# Initialize
pnpm exec husky init

# Create pre-commit hook (committed to repo)
echo "pnpm test" > .husky/pre-commit
```

With Husky, the hook is automatically installed for all team members.

## Test Coverage

### Worker Tests (49 tests total)

**Phone Validator** (`phone-validator.test.ts`) - 35 tests
- ✅ E.164 phone number normalization
- ✅ International format handling (UK, US, etc.)
- ✅ Input validation (null, undefined, empty strings)
- ✅ Length validation (7-15 digits)
- ✅ WhatsApp JID extraction
- ✅ Device suffix handling
- ✅ Error handling for invalid formats

**Database Auth State** (`database-auth-state.test.ts`) - 14 tests
- ✅ Session initialization (new vs. existing)
- ✅ Credentials persistence and restoration
- ✅ Connection status updates
- ✅ Auth state clearing
- ✅ Keys storage and retrieval
- ✅ Error handling and graceful degradation

### Web Tests (20 tests total)

**Auth Utilities** (`auth.test.ts`) - 11 tests
- ✅ System admin identification (security-critical)
- ✅ Case-insensitive email matching
- ✅ Environment variable handling
- ✅ Fallback to NEXT_PUBLIC_SYSTEM_ADMIN_EMAIL
- ✅ Edge cases (null, undefined, empty strings)

**Worker Client** (`worker-client.test.ts`) - 9 tests
- ✅ API endpoint URL construction
- ✅ Authentication header injection
- ✅ Custom headers merging
- ✅ Request method and body passing
- ✅ Response handling
- ✅ Network error handling

## What's Tested (Priority Order)

### ✅ High-Value Tests (Currently Implemented)
1. **Phone Validator** - Pure functions, critical for WhatsApp integration
2. **Auth Utilities** - Security-critical, prevents unauthorized access
3. **Database Auth State** - Complex state management, prevents connection loss
4. **Worker Client** - API communication layer

### 🔄 Future Test Candidates
1. **WhatsApp Connection** - Full connection lifecycle (requires more complex mocking)
2. **Message Processing** - Message capture pipeline
3. **Media Handler** - File upload/download logic
4. **API Routes** - Next.js API endpoint integration tests
5. **React Components** - UI component testing (lower priority)

## Mocking Strategy

### Supabase
- All Supabase client methods are mocked
- Chain-able query builder pattern supported
- Both `createClient` and `createBrowserClient` mocked

### Baileys (WhatsApp)
- Socket creation mocked
- Event emitter mocked
- Disconnect reasons available
- Version checking mocked

### Pino Logger
- All log methods mocked to reduce test noise
- Prevents console spam during test runs

### Environment Variables
- Test-specific env vars set in `vitest.setup.ts`
- Isolated from actual `.env` files

## Writing New Tests

### Example: Testing a Pure Function
```typescript
import { describe, it, expect } from 'vitest'
import { myFunction } from './my-module'

describe('myFunction', () => {
  it('should handle valid input', () => {
    expect(myFunction('valid')).toBe('expected')
  })

  it('should throw on invalid input', () => {
    expect(() => myFunction('invalid')).toThrow('Error message')
  })
})
```

### Example: Testing with Supabase
```typescript
import { vi, beforeEach } from 'vitest'

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: '123' }, error: null })
    }))
  }))
}))
```

## Best Practices

1. **Test business logic, not implementation details**
   - Focus on inputs, outputs, and side effects
   - Don't test internal private methods

2. **Mock external dependencies**
   - Supabase, Baileys, HTTP requests
   - File system operations

3. **Use descriptive test names**
   - ✅ "should reject phone numbers that are too short"
   - ❌ "test1"

4. **Test edge cases**
   - null, undefined, empty strings
   - Boundary values (min/max lengths)
   - Error conditions

5. **Keep tests focused**
   - One assertion per test (when possible)
   - Clear setup, execution, assertion phases

6. **Don't test trivial code**
   - Simple getters/setters
   - UI component styling
   - Third-party library behavior

## CI/CD Integration

Add to your CI pipeline:
```yaml
- name: Run tests
  run: pnpm test

- name: Check coverage
  run: pnpm test:coverage
```

## Troubleshooting

### Tests failing due to missing mocks
- Check that all external dependencies are mocked in `vitest.setup.ts`
- Verify mock return values match expected structure

### Environment variable issues
- Ensure test env vars are set in `vitest.setup.ts`
- Don't rely on `.env` files during tests

### Flaky tests
- Avoid timing-dependent assertions
- Use `await` for all async operations
- Clear mocks between tests with `vi.clearAllMocks()`

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Library](https://testing-library.com/)
- [Project DEVELOPER_GUIDELINES.md](./DEVELOPER_GUIDELINES.md) - Development commands and architecture
