# Winston Frontend Test Suite

This directory contains comprehensive Playwright end-to-end tests for the Winston streaming application frontend.

## Test Structure

### Navigation Tests
- **`tests/navigation/navigation.spec.ts`** - Basic navigation between summary and settings pages

### Stream Management Tests
- **`tests/streams/streams-crud.spec.ts`** - Core CRUD operations for streams
- **`tests/streams/substreams.spec.ts`** - SubStream management functionality  
- **`tests/streams/error-handling.spec.ts`** - Error scenarios and edge cases
- **`tests/streams/ux-accessibility.spec.ts`** - User experience and accessibility features
- **`tests/streams/integration.spec.ts`** - End-to-end workflow and integration tests

### Summary Page Tests
- **`tests/summary/summary.spec.ts`** - Summary page functionality and navigation

## Page Objects

### Shell (`playwright/pages/shell.ts`)
Handles the main navigation and menu interactions:
- `openMenu()` - Opens the hamburger navigation menu
- `goToSummary()` - Navigates to the summary page
- `goToSettings()` - Navigates to the settings page

### StreamsPage (`playwright/pages/streams.ts`)
Provides methods for stream management operations:
- `createStream(name)` - Creates a new stream
- `editStream(streamName)` - Enters edit mode for a stream
- `deleteStream(streamName)` - Deletes a stream with confirmation
- `addSubstream()` - Adds a substream to the current stream
- `fillSubstreamDetails(name, url)` - Fills substream form fields
- And many more utility methods...

## Test Categories

### CRUD Operations
Tests cover all basic Create, Read, Update, Delete operations for both streams and substreams:
- Creating streams with validation
- Editing stream names and properties
- Deleting streams with confirmation dialogs
- Managing multiple streams simultaneously

### SubStream Management
Comprehensive testing of substream functionality:
- Adding substreams to existing streams
- Validating RTSP URL format
- Editing substream properties
- Removing substreams
- Handling multiple substreams per stream

### Error Handling
Tests various error scenarios:
- Network failures and offline state
- Invalid input validation
- Concurrent editing attempts
- Browser refresh during operations
- Form validation errors

### User Experience & Accessibility
Ensures the application is usable and accessible:
- Keyboard navigation
- ARIA labels and roles
- Screen reader compatibility
- Focus management
- Responsive design across viewports
- Loading states and visual feedback

### Integration Testing
End-to-end workflows and cross-feature testing:
- Complete stream management workflows
- Data persistence across sessions
- Navigation state management
- Performance with multiple streams
- Business rule validation

## Running Tests

### Prerequisites
1. Start the frontend development server:
   ```bash
   npm run dev
   ```
   The server should be running on `http://localhost:5173`

2. Ensure the backend is running and accessible for full integration tests

### Execute Tests
```bash
# Run all tests
npx playwright test

# Run specific test suite
npx playwright test tests/streams/

# Run specific test file
npx playwright test tests/streams/streams-crud.spec.ts

# Run tests with UI mode for debugging
npx playwright test --ui

# Run tests in headed mode (show browser)
npx playwright test --headed

# Generate and view test report
npx playwright show-report
```

### Debug Tests
```bash
# Debug a specific test
npx playwright test tests/streams/streams-crud.spec.ts --debug

# Run with trace viewer
npx playwright test --trace on
```

## Test Data Strategy

Tests use timestamp-based naming to avoid conflicts:
```typescript
const streamName = `Test Stream ${Date.now()}`;
```

This ensures each test run uses unique names and can run independently.

## Configuration

The test configuration in `playwright.config.ts` includes:
- Base URL: `http://localhost:5173`
- Timeout: 30 seconds for tests, 10 seconds for assertions
- Retries: 2 retries on CI, 0 locally
- Screenshots and videos: Only on failure
- Trace: On first retry

## CI/CD Integration

Tests are configured for CI environments:
- Reduced parallelism on CI
- Automatic retries on failure
- HTML report generation
- Trace collection for debugging

## Best Practices

1. **Test Independence**: Each test should be able to run independently
2. **Descriptive Names**: Test names clearly describe what is being tested
3. **Page Objects**: Use page objects for reusable interactions
4. **Assertions**: Use meaningful assertions with proper waiting
5. **Cleanup**: Tests clean up after themselves when possible
6. **Realistic Data**: Use realistic test data that matches production scenarios

## Maintenance

When updating the application:

1. **New Features**: Add corresponding test cases
2. **UI Changes**: Update selectors and page objects
3. **API Changes**: Update test expectations and data
4. **Dependencies**: Keep Playwright updated for latest features

## Troubleshooting

### Common Issues

1. **Timeout Errors**: Increase timeouts or improve waiting strategies
2. **Flaky Tests**: Add proper waits and stable selectors
3. **Selector Changes**: Update page objects when UI changes
4. **Test Dependencies**: Ensure tests don't depend on each other

### Debug Mode
Use `--debug` flag to step through tests interactively and inspect the browser state.

### Trace Viewer
When tests fail, check the trace files in `test-results/` for detailed execution information.
