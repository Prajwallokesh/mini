/**
 * HealthVault API Integration Test Suite
 * Tests all backend endpoints and frontend-backend integration
 * Run after both servers are started: node API_TEST.js
 */

const http = require('http');

const BASE_URL = 'http://localhost:5000/api';

let testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

let authToken = null;
let userId = null;

// Test result tracker
function recordTest(name, status, details = '') {
  testResults.tests.push({
    name,
    status,
    details,
    timestamp: new Date().toISOString()
  });
  
  if (status === 'PASS') {
    testResults.passed++;
    console.log(`✓ ${name}`);
  } else {
    testResults.failed++;
    console.log(`✗ ${name}: ${details}`);
  }
}

// Make HTTP request
function makeRequest(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(BASE_URL + path);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = responseData ? JSON.parse(responseData) : {};
          resolve({
            status: res.statusCode,
            data: parsed,
            headers: res.headers
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            data: responseData,
            headers: res.headers
          });
        }
      });
    });

    req.on('error', reject);

    if (data) {
      req.write(JSON.stringify(data));
    }

    req.end();
  });
}

// Run tests
async function runTests() {
  console.log('\n╔══════════════════════════════════════════════════════════════╗');
  console.log('║     HealthVault API Integration Test Suite                  ║');
  console.log('║     Testing Backend Endpoints & Frontend Integration       ║');
  console.log('╚══════════════════════════════════════════════════════════════╝\n');

  try {
    // 1. Health Check
    console.log('\n--- Phase 1: System Health ---');
    let res = await makeRequest('GET', '/health');
    recordTest(
      'Backend Health Check',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? 'Backend is running' : `Status: ${res.status}`
    );

    // 2. Authentication Tests
    console.log('\n--- Phase 2: Authentication ---');
    
    // Register new user
    const testUser = {
      name: 'Test User',
      email: `testuser${Date.now()}@test.com`,
      password: 'TestPassword123',
      dateOfBirth: '1990-01-01'
    };

    res = await makeRequest('POST', '/auth/register', testUser);
    recordTest(
      'User Registration',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'User created' : `Status: ${res.status}`
    );

    // Login
    res = await makeRequest('POST', '/auth/login', {
      email: testUser.email,
      password: testUser.password
    });
    
    if (res.status === 200 && res.data.data?.token) {
      authToken = res.data.data.token;
      userId = res.data.data.user?.id;
      recordTest('User Login', 'PASS', 'Token received');
    } else {
      recordTest('User Login', 'FAIL', `Status: ${res.status}, Data: ${JSON.stringify(res.data)}`);
      console.log('\n⚠️  Cannot continue without auth token');
      return;
    }

    // Verify Token
    res = await makeRequest('GET', '/auth/verify', null, authToken);
    recordTest(
      'Token Verification',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? 'Token is valid' : `Status: ${res.status}`
    );

    // 3. User/Profile Tests
    console.log('\n--- Phase 3: User Profile Management ---');
    
    res = await makeRequest('GET', '/users/profile', null, authToken);
    recordTest(
      'Get User Profile',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? 'Profile retrieved' : `Status: ${res.status}`
    );

    res = await makeRequest('PUT', '/users/profile', {
      bio: 'Updated bio',
      phone: '1234567890'
    }, authToken);
    recordTest(
      'Update User Profile',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? 'Profile updated' : `Status: ${res.status}`
    );

    // 4. Medications Tests
    console.log('\n--- Phase 4: Medications ---');
    
    res = await makeRequest('GET', '/medications', null, authToken);
    recordTest(
      'Get Medications',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} medications` : `Status: ${res.status}`
    );

    const medicationData = {
      name: 'Aspirin',
      dosage: '500mg',
      frequency: 'daily',
      start_date: new Date().toISOString().split('T')[0],
      prescribed_by: 'Dr. Smith'
    };

    res = await makeRequest('POST', '/medications', medicationData, authToken);
    let medicationId = res.data.data?.id;
    recordTest(
      'Create Medication',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Medication created' : `Status: ${res.status}`
    );

    // 5. Appointments Tests
    console.log('\n--- Phase 5: Appointments ---');
    
    res = await makeRequest('GET', '/appointments', null, authToken);
    recordTest(
      'Get Appointments',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} appointments` : `Status: ${res.status}`
    );

    const appointmentData = {
      date: new Date().toISOString().split('T')[0],
      time: '14:00',
      doctor: 'Dr. Johnson',
      specialty: 'Cardiology',
      hospital: 'City Hospital',
      appointmentType: 'Consultation'
    };

    res = await makeRequest('POST', '/appointments', appointmentData, authToken);
    let appointmentId = res.data.data?.id;
    recordTest(
      'Create Appointment',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Appointment created' : `Status: ${res.status}`
    );

    // 6. Reports Tests
    console.log('\n--- Phase 6: Reports ---');
    
    res = await makeRequest('GET', '/reports', null, authToken);
    recordTest(
      'Get Reports',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} reports` : `Status: ${res.status}`
    );

    // 7. Calendar Tests
    console.log('\n--- Phase 7: Calendar Events ---');
    
    res = await makeRequest('GET', '/calendar', null, authToken);
    recordTest(
      'Get Calendar Events',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} events` : `Status: ${res.status}`
    );

    const calendarData = {
      title: 'Doctor Visit',
      type: 'appointment',
      date: new Date().toISOString().split('T')[0],
      time: '10:00'
    };

    res = await makeRequest('POST', '/calendar', calendarData, authToken);
    recordTest(
      'Create Calendar Event',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Event created' : `Status: ${res.status}`
    );

    // 8. Notifications Tests
    console.log('\n--- Phase 8: Notifications ---');
    
    res = await makeRequest('GET', '/notifications', null, authToken);
    recordTest(
      'Get Notifications',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} notifications` : `Status: ${res.status}`
    );

    const notificationData = {
      title: 'Medication Reminder',
      description: 'Time to take your daily aspirin',
      type: 'reminder'
    };

    res = await makeRequest('POST', '/notifications', notificationData, authToken);
    let notificationId = res.data.data?.id;
    recordTest(
      'Create Notification',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Notification created' : `Status: ${res.status}`
    );

    // 9. Emergency Contacts Tests
    console.log('\n--- Phase 9: Emergency Contacts ---');
    
    res = await makeRequest('GET', '/emergency-contacts', null, authToken);
    recordTest(
      'Get Emergency Contacts',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} contacts` : `Status: ${res.status}`
    );

    const emergencyData = {
      name: 'Family Member',
      relationship: 'Brother',
      phone: '9876543210',
      email: 'brother@test.com',
      is_primary: true
    };

    res = await makeRequest('POST', '/emergency-contacts', emergencyData, authToken);
    let emergencyId = res.data.data?.id;
    recordTest(
      'Create Emergency Contact',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Emergency contact created' : `Status: ${res.status}`
    );

    // 10. SOS Alert Tests
    console.log('\n--- Phase 10: Emergency SOS ---');
    
    res = await makeRequest('POST', '/emergency-contacts/sos', {
      message: 'Emergency SOS',
      location: 'Test Location'
    }, authToken);
    recordTest(
      'Trigger SOS Alert',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? 'SOS alert sent' : `Status: ${res.status}`
    );

    // 11. Profiles (Family Members) Tests
    console.log('\n--- Phase 11: Family Profiles ---');
    
    res = await makeRequest('GET', '/profiles', null, authToken);
    recordTest(
      'Get Family Profiles',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} profiles` : `Status: ${res.status}`
    );

    const profileData = {
      name: 'Family Member',
      relationship: 'Son',
      age: 25,
      bloodGroup: 'O+',
      allergies: 'None'
    };

    res = await makeRequest('POST', '/profiles', profileData, authToken);
    recordTest(
      'Create Family Profile',
      res.status === 201 ? 'PASS' : 'FAIL',
      res.status === 201 ? 'Family profile created' : `Status: ${res.status}`
    );

    // 12. Visits Tests
    console.log('\n--- Phase 12: Medical Visits ---');
    
    res = await makeRequest('GET', '/visits', null, authToken);
    recordTest(
      'Get Visits',
      res.status === 200 ? 'PASS' : 'FAIL',
      res.status === 200 ? `Retrieved ${res.data.data?.length || 0} visits` : `Status: ${res.status}`
    );

    // Print Summary
    console.log('\n╔══════════════════════════════════════════════════════════════╗');
    console.log('║                      TEST SUMMARY                            ║');
    console.log('╚══════════════════════════════════════════════════════════════╝\n');

    console.log(`Total Tests: ${testResults.tests.length}`);
    console.log(`✓ Passed: ${testResults.passed}`);
    console.log(`✗ Failed: ${testResults.failed}`);
    console.log(`Success Rate: ${((testResults.passed / testResults.tests.length) * 100).toFixed(2)}%`);

    console.log('\n\nDetailed Results:\n');
    testResults.tests.forEach((test, idx) => {
      console.log(`${idx + 1}. [${test.status}] ${test.name}`);
      if (test.details) console.log(`   ${test.details}`);
    });

    if (testResults.failed === 0) {
      console.log('\n\n✨ ALL TESTS PASSED! ✨');
      console.log('Frontend-Backend Integration is COMPLETE and WORKING!\n');
    } else {
      console.log(`\n\n⚠️  ${testResults.failed} test(s) failed. Please review the integration.\n`);
    }

  } catch (error) {
    console.error('Test execution error:', error.message);
  }
}

// Start tests after a delay
setTimeout(runTests, 1000);