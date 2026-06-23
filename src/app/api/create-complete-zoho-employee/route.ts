// app/api/create-complete-zoho-employee/route.ts

export async function POST(request: Request) {
  try {
    const { employeeData, accessToken, apiDomain } = await request.json();

    console.log('=== ZOHO EMPLOYEE CREATION ===');
    console.log('API Domain:', apiDomain);

    if (!employeeData.email || !accessToken) {
      return Response.json({
        success: false,
        message: 'Employee email and access token are required'
      }, { status: 400 });
    }

    // Test different field formats and endpoints
    const testCombinations = [
      {
        name: 'Standard Format - Employee Form',
        url: `${apiDomain}/people/api/forms/employee/insertRecord`,
        method: 'POST',
        headers: {
          'Authorization': `Zoho-oauthtoken ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          'inputData': JSON.stringify({
            "First Name": employeeData.firstName,
            "Last Name": employeeData.lastName,
            "Email ID": employeeData.email,
            "Employee Status": "Active"
          })
        })
      },
      {
        name: 'Standard Format - JSON',
        url: `${apiDomain}/people/api/forms/employee/insertRecord`,
        method: 'POST',
        headers: {
          'Authorization': `Zoho-oauthtoken ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          "First Name": employeeData.firstName,
          "Last Name": employeeData.lastName,
          "Email ID": employeeData.email,
          "Employee Status": "Active"
        })
      },
      {
        name: 'CamelCase Format',
        url: `${apiDomain}/people/api/forms/employee/insertRecord`,
        method: 'POST',
        headers: {
          'Authorization': `Zoho-oauthtoken ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          "firstName": employeeData.firstName,
          "lastName": employeeData.lastName,
          "emailId": employeeData.email,
          "employeeStatus": "Active"
        })
      },
      {
        name: 'Records API',
        url: `${apiDomain}/people/api/records/employee`,
        method: 'POST',
        headers: {
          'Authorization': `Zoho-oauthtoken ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          data: [{
            "First Name": employeeData.firstName,
            "Last Name": employeeData.lastName,
            "Email ID": employeeData.email,
            "Employee Status": "Active"
          }]
        })
      }
    ];

    const allResults = [];

    // Test each combination
    for (const test of testCombinations) {
      console.log(`\nTesting: ${test.name}`);
      
      try {
        const response = await fetch(test.url, {
          method: test.method,
          headers: test.headers,
          body: test.body
        });

        const responseText = await response.text();
        let responseData;
        
        try {
          responseData = JSON.parse(responseText);
        } catch {
          responseData = { rawResponse: responseText };
        }

        const isSuccess = response.ok || 
                         responseData.status === 'success' || 
                         responseData.result;

        const result = {
          test: test.name,
          status: response.status,
          success: isSuccess,
          response: responseData
        };

        allResults.push(result);

        if (isSuccess) {
          const employeeId = responseData.result?.id || 
                           responseData.result?.pkId ||
                           employeeData.employeeId ||
                           'created';

          console.log('✅ SUCCESS with:', test.name);
          
          return Response.json({
            success: true,
            message: 'Employee created successfully!',
            employeeId,
            method: test.name,
            details: responseData,
            totalAttempts: allResults.length
          });
        }

      } catch (error: any) {
        allResults.push({
          test: test.name,
          status: 'ERROR',
          success: false,
          error: error.message
        });
      }
    }

    // All attempts failed
    return Response.json({
      success: false,
      message: 'All employee creation methods failed',
      suggestions: [
        'Check if Zoho People is enabled in your organization',
        'Verify OAuth scopes include ZohoPeople.employee.ALL',
        'Check if employee with this email already exists'
      ],
      totalAttempts: allResults.length,
      sampleErrors: allResults.slice(0, 3)
    }, { status: 400 });

  } catch (error: any) {
    console.error('Error in employee creation:', error);
    return Response.json({
      success: false,
      message: 'Server error during employee creation',
      error: error.message
    }, { status: 500 });
  }
}