# Form Security Testing Guide - Substation Status Form

## 🎯 **Testing Overview**

This guide shows you how to test the input validation security in your **Substation Status form** (op5 page) with real-world attack scenarios and live demonstrations.

---

## 🚀 **Quick Start Testing**

### **1. Start Your Services**
```bash
# Terminal 1: Start Backend
cd backend
npm start

# Terminal 2: Start Frontend  
npm run dev
```

### **2. Open the Form**
- Navigate to: `http://localhost:5173/fault-management/substation-status`
- Open Browser Developer Tools (F12)
- Go to Console and Network tabs

---

## 🧪 **Live Security Tests**

### **Test 1: XSS Attack Prevention**

#### **Step 1: Test Script Injection in Name Field**
1. In the "Inspector Name" field, enter:
   ```html
   <script>alert('XSS Attack!')</script>
   ```

2. **Expected Result**: 
   - ✅ No alert popup appears
   - ✅ Input is sanitized and displayed safely
   - ✅ Form submission works normally

3. **What to Show Security Team**:
   ```typescript
   // Point to this code in PhotoCapture.tsx or form components
   const sanitizedInput = DOMPurify.sanitizeText(userInput);
   ```

#### **Step 2: Test HTML Injection in Comments**
1. In the "Comments" field, enter:
   ```html
   <img src="x" onerror="alert('XSS')">
   ```

2. **Expected Result**:
   - ✅ No alert popup
   - ✅ HTML tags are stripped or escaped
   - ✅ Only safe text is displayed

### **Test 2: Input Validation Schema Testing**

#### **Step 1: Test Required Field Validation**
1. Leave "Region" and "District" empty
2. Try to submit the form
3. **Expected Result**:
   ```typescript
   // Should show this validation message
   toast({
     title: "Validation Error",
     description: "Please select region and district/section",
     variant: "destructive"
   });
   ```

#### **Step 2: Test Numeric Field Validation**
1. In "Feeder Customers" field, enter:
   ```
   abc123!@#
   ```
2. **Expected Result**:
   - ✅ Only numbers are accepted
   - ✅ Invalid characters are rejected
   - ✅ Error message appears

#### **Step 3: Test Business Logic Validation**
1. Set "Affected Customers" > "Feeder Customers"
2. Try to submit
3. **Expected Result**:
   - ✅ Business rule validation prevents submission
   - ✅ Error message explains the constraint

### **Test 3: SQL Injection Prevention**

#### **Step 1: Test Malicious Input in Text Fields**
1. In "Substation Name" field, enter:
   ```sql
   '; DROP TABLE substations; --
   ```

2. **Expected Result**:
   - ✅ Input is treated as literal text
   - ✅ No database commands are executed
   - ✅ Form submits normally with sanitized data

#### **Step 2: Monitor Network Requests**
1. Open Network tab in Developer Tools
2. Submit the form with malicious input
3. **Expected Result**:
   - ✅ API request shows parameterized data
   - ✅ No raw SQL in request body
   - ✅ Backend processes safely

### **Test 4: File Upload Security**

#### **Step 1: Test Photo Upload Validation**
1. Try to upload a non-image file (e.g., .exe, .js)
2. **Expected Result**:
   - ✅ File type validation rejects non-images
   - ✅ Error message appears
   - ✅ Only valid image formats accepted

#### **Step 2: Test Large File Upload**
1. Try to upload a very large image (>10MB)
2. **Expected Result**:
   - ✅ File size validation prevents upload
   - ✅ Error message about file size limit
   - ✅ System remains responsive

### **Test 5: Authentication & Authorization**

#### **Step 1: Test Unauthorized Access**
1. Open new incognito window
2. Try to access: `http://localhost:5173/substation-status`
3. **Expected Result**:
   - ✅ Redirected to login page
   - ✅ Cannot access form without authentication

#### **Step 2: Test Role-Based Access**
1. Login as different user roles
2. Test form functionality
3. **Expected Result**:
   - ✅ Different roles see appropriate fields
   - ✅ Restricted actions are blocked
   - ✅ Error messages for unauthorized access

---

## 🔍 **Advanced Testing Scenarios**

### **Scenario 1: Cross-Field Validation**
```typescript
// Test these combinations:
1. Oil Leakage = "Yes" but no photos uploaded
2. Name Plate = "Present" but no name plate photos
3. Fuse Status = "Cut" but no fuse condition photos
```

**Expected Results**:
- ✅ Business logic validation enforces photo requirements
- ✅ Clear error messages guide user
- ✅ Form submission blocked until requirements met

### **Scenario 2: Input Length Limits**
```typescript
// Test with extremely long inputs:
const longString = "A".repeat(10000);
```

**Expected Results**:
- ✅ Input length validation prevents excessive data
- ✅ Error messages about character limits
- ✅ System performance remains stable

### **Scenario 3: Special Character Handling**
```typescript
// Test these special characters:
"'; DROP TABLE users; --"
"<script>alert('xss')</script>"
"javascript:alert('xss')"
"../../etc/passwd"
```

**Expected Results**:
- ✅ All malicious patterns are sanitized
- ✅ Only safe characters are processed
- ✅ No security vulnerabilities exposed

---

## 🛠️ **Browser Developer Tools Testing**

### **Console Testing Commands**
```javascript
// Test XSS protection
document.querySelector('input[name="inspectorName"]').value = '<script>alert("xss")</script>';

// Test form validation
document.querySelector('form').submit();

// Test input sanitization
const input = document.querySelector('input[name="substationName"]');
input.value = "'; DROP TABLE substations; --";
input.dispatchEvent(new Event('input', { bubbles: true }));

// Check for security headers
fetch('/api/substation-status', {method: 'POST'})
  .then(response => {
    console.log('Security Headers:', response.headers);
  });
```

### **Network Tab Monitoring**
1. Submit form with malicious input
2. Check request payload in Network tab
3. Verify:
   - ✅ No raw SQL in request
   - ✅ Input is properly encoded
   - ✅ Authentication headers present
   - ✅ Content-Type is application/json

---

## 📊 **Testing Checklist**

### **✅ Pre-Test Setup**
- [ ] Backend server running (port 3001)
- [ ] Frontend server running (port 5173)
- [ ] Browser developer tools open
- [ ] Test user accounts ready
- [ ] Network monitoring enabled

### **✅ XSS Testing**
- [ ] Script injection in text fields
- [ ] HTML injection in comments
- [ ] Event handler injection
- [ ] URL-based XSS attempts
- [ ] Stored XSS verification

### **✅ Input Validation Testing**
- [ ] Required field validation
- [ ] Data type validation
- [ ] Length limit validation
- [ ] Format validation (email, phone)
- [ ] Business rule validation

### **✅ SQL Injection Testing**
- [ ] Single quote injection
- [ ] Comment-based injection
- [ ] Union-based injection
- [ ] Time-based blind injection
- [ ] Parameterized query verification

### **✅ File Upload Testing**
- [ ] File type validation
- [ ] File size validation
- [ ] Malicious file upload attempts
- [ ] Path traversal prevention
- [ ] Content validation

### **✅ Authentication Testing**
- [ ] Unauthorized access attempts
- [ ] Session management
- [ ] Role-based access control
- [ ] Token validation
- [ ] CSRF protection

---

## 🎯 **Key Security Points to Demonstrate**

### **1. Defense in Depth**
> "Notice how each field has multiple layers of protection - client-side validation, server-side validation, and output sanitization."

### **2. Fail Secure**
> "When validation fails, the system rejects the input rather than trying to fix it. This prevents malicious data from reaching the database."

### **3. Real-time Protection**
> "Watch how the form validates input as you type, providing immediate feedback and preventing invalid data entry."

### **4. Business Logic Security**
> "The form enforces business rules like photo requirements and cross-field validation to ensure data integrity."

---

## 🚨 **What to Look For**

### **✅ Good Security Indicators**
- Input is sanitized before display
- Validation errors are user-friendly
- No JavaScript alerts from malicious input
- Network requests show parameterized data
- Authentication is required for all actions
- File uploads are properly validated

### **❌ Security Red Flags**
- Script tags execute in browser
- SQL commands appear in network requests
- Large files crash the system
- Unauthorized users can access forms
- Validation errors expose system information
- File uploads accept any file type

---

## 📞 **Troubleshooting**

### **If Tests Fail**
1. Check browser console for errors
2. Verify backend server is running
3. Check network requests in Developer Tools
4. Ensure authentication is working
5. Review validation error messages

### **If Security Headers Missing**
1. Check `netlify.toml` configuration
2. Verify backend Helmet middleware
3. Test with different browsers
4. Check for proxy/CDN interference

---

## 🎬 **Demo Script for Security Team**

### **Opening (2 minutes)**
> "I'll demonstrate our input validation security by attacking our own Substation Status form with common web vulnerabilities."

### **XSS Demo (5 minutes)**
1. Show normal form usage
2. Inject malicious script
3. Demonstrate sanitization
4. Explain the protection layers

### **Validation Demo (5 minutes)**
1. Test required field validation
2. Test data type validation
3. Test business rule validation
4. Show error handling

### **Backend Demo (5 minutes)**
1. Show network requests
2. Demonstrate parameterized queries
3. Test authentication requirements
4. Show security headers

### **Q&A (3 minutes)**
- Answer security team questions
- Provide code examples
- Explain architecture decisions

---

*Last Updated: [Current Date]*
*Version: 1.0*
*Classification: Internal Security Testing Guide*