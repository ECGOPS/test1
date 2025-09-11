// Form Field Diagnostic Script
// Copy and paste this into your browser console to find all form fields

console.log('🔍 Form Field Diagnostic - Substation Status Form');
console.log('================================================');

// Find all input fields
console.log('📋 Input Fields:');
document.querySelectorAll('input').forEach((input, index) => {
  console.log(`${index + 1}. ID: "${input.id || 'NO ID'}" | Type: "${input.type || 'text'}" | Name: "${input.name || 'NO NAME'}" | Placeholder: "${input.placeholder || 'NO PLACEHOLDER'}"`);
});

// Find all textareas
console.log('\n📋 Textarea Fields:');
document.querySelectorAll('textarea').forEach((textarea, index) => {
  console.log(`${index + 1}. ID: "${textarea.id || 'NO ID'}" | Name: "${textarea.name || 'NO NAME'}" | Placeholder: "${textarea.placeholder || 'NO PLACEHOLDER'}"`);
});

// Find all select elements
console.log('\n📋 Select Fields:');
document.querySelectorAll('select').forEach((select, index) => {
  console.log(`${index + 1}. ID: "${select.id || 'NO ID'}" | Name: "${select.name || 'NO NAME'}"`);
});

// Find all form elements
console.log('\n📋 Form Elements:');
document.querySelectorAll('form').forEach((form, index) => {
  console.log(`${index + 1}. Form found with ${form.elements.length} elements`);
});

// Test specific field access
console.log('\n🧪 Testing Field Access:');
const testFields = ['substationName', 'substationNumber', 'location', 'rating', 'latitude', 'longitude'];
testFields.forEach(fieldId => {
  const element = document.getElementById(fieldId);
  if (element) {
    console.log(`✅ Found field: ${fieldId} (${element.tagName})`);
  } else {
    console.log(`❌ Missing field: ${fieldId}`);
  }
});

console.log('\n🎯 Use the field IDs above for your security tests!');
