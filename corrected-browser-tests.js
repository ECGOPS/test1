// CORRECTED Browser Console Security Tests for Substation Status Form
// Copy and paste these commands one by one in your browser console

console.log('🔐 Starting CORRECTED Substation Status Form Security Tests...');

// Test 1: XSS Protection in Substation Name Field
console.log('🧪 Test 1: XSS Protection in Substation Name Field');
const substationNameInput = document.getElementById('substationName');
if (substationNameInput) {
  substationNameInput.value = '<script>alert("XSS Attack!")</script>';
  console.log('✅ Injected XSS payload into substation name field');
  console.log('Expected: No alert popup should appear');
} else {
  console.log('❌ Could not find substation name input field');
  console.log('Available input fields:');
  document.querySelectorAll('input[id]').forEach(input => {
    console.log(`  - ${input.id}: ${input.type || 'text'}`);
  });
}

// Test 2: SQL Injection in Substation Number Field
console.log('🧪 Test 2: SQL Injection in Substation Number Field');
const substationNumberInput = document.getElementById('substationNumber');
if (substationNumberInput) {
  substationNumberInput.value = "'; DROP TABLE substations; --";
  console.log('✅ Injected SQL payload into substation number field');
  console.log('Expected: Input should be treated as literal text');
} else {
  console.log('❌ Could not find substation number input field');
}

// Test 3: Input Validation - Required Fields
console.log('🧪 Test 3: Testing Required Field Validation');
const form = document.querySelector('form');
if (form) {
  console.log('✅ Found form, attempting submission without required fields');
  form.submit();
  console.log('Expected: Validation errors should appear');
} else {
  console.log('❌ Could not find form element');
}

// Test 4: Test Location Field with Malicious Input
console.log('🧪 Test 4: Testing Location Field with Malicious Input');
const locationInput = document.getElementById('location');
if (locationInput) {
  locationInput.value = '<img src="x" onerror="alert(\'XSS\')">';
  console.log('✅ Injected HTML with event handler into location field');
  console.log('Expected: No alert should appear, HTML should be sanitized');
} else {
  console.log('❌ Could not find location input field');
}

// Test 5: Test General Notes with Script Injection
console.log('🧪 Test 5: Testing General Notes with Script Injection');
const generalNotesTextarea = document.querySelector('textarea[placeholder*="general notes"]');
if (generalNotesTextarea) {
  generalNotesTextarea.value = 'javascript:alert("XSS")';
  console.log('✅ Injected JavaScript URL into general notes');
  console.log('Expected: No script execution should occur');
} else {
  console.log('❌ Could not find general notes textarea');
  console.log('Available textareas:');
  document.querySelectorAll('textarea').forEach(textarea => {
    console.log(`  - placeholder: ${textarea.placeholder || 'none'}`);
  });
}

// Test 6: Test Numeric Field Validation
console.log('🧪 Test 6: Testing Numeric Field Validation');
const latitudeInput = document.getElementById('latitude');
if (latitudeInput) {
  latitudeInput.value = 'abc123!@#';
  console.log('✅ Injected non-numeric data into latitude field');
  console.log('Expected: Only numeric values should be accepted');
} else {
  console.log('❌ Could not find latitude input field');
}

// Test 7: Test Rating Field
console.log('🧪 Test 7: Testing Rating Field');
const ratingInput = document.getElementById('rating');
if (ratingInput) {
  ratingInput.value = '<script>alert("XSS")</script>';
  console.log('✅ Injected XSS payload into rating field');
  console.log('Expected: No alert should appear');
} else {
  console.log('❌ Could not find rating input field');
}

// Test 8: Check Security Headers
console.log('🧪 Test 8: Checking Security Headers');
fetch('http://localhost:3001/api/substation-status', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({ test: 'data' })
})
.then(response => {
  console.log('📡 API Response Status:', response.status);
  console.log('📡 Security Headers:');
  const securityHeaders = [
    'x-frame-options',
    'x-content-type-options',
    'x-xss-protection',
    'strict-transport-security',
    'content-security-policy'
  ];
  
  securityHeaders.forEach(header => {
    const value = response.headers.get(header);
    if (value) {
      console.log(`  ✅ ${header}: ${value.substring(0, 50)}${value.length > 50 ? '...' : ''}`);
    } else {
      console.log(`  ❌ ${header}: Missing`);
    }
  });
})
.catch(error => {
  console.log('❌ API Test Error:', error.message);
  console.log('Expected: 401 Unauthorized or 403 Forbidden');
});

// Test 9: List All Available Form Elements
console.log('🧪 Test 9: Listing All Available Form Elements');
console.log('📋 All Input Fields with IDs:');
document.querySelectorAll('input[id]').forEach(input => {
  console.log(`  - ID: ${input.id}, Type: ${input.type || 'text'}, Value: ${input.value || 'empty'}`);
});

console.log('📋 All Textareas:');
document.querySelectorAll('textarea').forEach(textarea => {
  console.log(`  - Placeholder: ${textarea.placeholder || 'none'}, Value: ${textarea.value || 'empty'}`);
});

console.log('📋 All Select Elements:');
document.querySelectorAll('select').forEach(select => {
  console.log(`  - ID: ${select.id || 'none'}, Value: ${select.value || 'empty'}`);
});

// Test 10: Test Form Data Sanitization
console.log('🧪 Test 10: Testing Form Data Sanitization');
setTimeout(() => {
  if (form) {
    const formData = new FormData(form);
    console.log('📊 Form Data Contents:');
    for (let [key, value] of formData.entries()) {
      console.log(`  ${key}: ${value}`);
    }
    console.log('Expected: All values should be sanitized, no script tags visible');
  }
}, 1000);

console.log('🎯 Security Tests Complete!');
console.log('📋 Check the results above and verify:');
console.log('  - No JavaScript alerts appeared');
console.log('  - Input validation errors show for invalid data');
console.log('  - API requests return proper authentication errors');
console.log('  - Security headers are present');
console.log('  - Form data is properly sanitized');
