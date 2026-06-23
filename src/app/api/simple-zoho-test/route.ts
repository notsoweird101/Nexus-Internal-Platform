// app/api/simple-zoho-test/route.ts

interface RequestBody {
    accessToken: string;
    email: string;
    firstName: string;
    lastName?: string;
  }
  
  export async function POST(request: Request) {
    try {
      const { accessToken, email, firstName, lastName }: RequestBody = await request.json();
  
      console.log('=== SIMPLE ZOHO EMPLOYEE CREATION TEST ===');
      
      const apiDomain = 'https://people.zoho.in'; // Your working domain
      
      // Test with minimal data first
      const minimalEmployee = {
        "First Name": firstName,
        "Email ID": email
      };
      
      console.log('Testing with minimal data:', minimalEmployee);
      
      // Try different endpoint formats that commonly work
      const testEndpoints = [
        {
          name: 'Standard Employee Form',
          url: `${apiDomain}/people/api/forms/employee/insertRecord`,
          method: 'POST',
          headers: {
            'Authorization': `Zoho-oauthtoken ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(minimalEmployee)
        },
        {
          name: 'Employee Form with InputData',
          url: `${apiDomain}/people/api/forms/employee/insertRecord`,
          method: 'POST',
          headers: {
            'Authorization': `Zoho-oauthtoken ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputData: minimalEmployee })
        },
        {
          name: 'Form URL Encoded',
          url: `${apiDomain}/people/api/forms/employee/insertRecord`,
          method: 'POST',
          headers: {
            'Authorization': `Zoho-oauthtoken ${accessToken}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: new URLSearchParams({
            'inputData': JSON.stringify(minimalEmployee)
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
            data: [minimalEmployee]
          })
        },
        {
          name: 'Alternative Employee Endpoint',
          url: `${apiDomain}/people/api/employees`,
          method: 'POST',
          headers: {
            'Authorization': `Zoho-oauthtoken ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(minimalEmployee)
        }
      ];
  
      const results = [];
      let successfulCreation = null;
  
      for (const endpoint of testEndpoints) {
        console.log(`\n--- Testing: ${endpoint.name} ---`);
        console.log('URL:', endpoint.url);
        console.log('Body:', endpoint.body);
        
        try {
          const response = await fetch(endpoint.url, {
            method: endpoint.method,
            headers: endpoint.headers,
            body: endpoint.body
          });
  
          const responseText = await response.text();
          console.log(`Status: ${response.status}`);
          console.log(`Response: ${responseText}`);
          
          let responseData: any = {};
          try {
            responseData = JSON.parse(responseText);
          } catch (parseError) {
            responseData = { rawResponse: responseText };
          }
  
          const result = {
            endpoint: endpoint.name,
            url: endpoint.url,
            status: response.status,
            success: response.ok,
            response: responseData,
            rawResponse: responseText,
            employeeId: undefined as string | undefined
          };
  
          results.push(result);
  
          // Check if this was successful
          if (response.ok || 
              responseData.status === 'success' || 
              responseData.result || 
              responseData.data) {
            
            console.log('✅ SUCCESS! Employee may have been created');
            successfulCreation = result;
            
            // Try to extract employee ID
            const employeeId = responseData.result?.id || 
                             responseData.result?.pkId ||
                             responseData.data?.[0]?.id ||
                             responseData.id ||
                             'unknown';
            
            result.employeeId = employeeId;
            break; // Stop testing once we find a working method
          }
  
        } catch (fetchError: any) {
          console.error(`Error with ${endpoint.name}:`, fetchError);
          results.push({
            endpoint: endpoint.name,
            url: endpoint.url,
            status: 'ERROR',
            success: false,
            error: fetchError.message,
            employeeId: undefined as string | undefined
          });
        }
      }
  
      // If no success, try with more complete employee data
      if (!successfulCreation) {
        console.log('\n=== TRYING WITH COMPLETE EMPLOYEE DATA ===');
        
        const completeEmployee = {
          "First Name": firstName,
          "Last Name": lastName || "User",
          "Email ID": email,
          "Employee Status": "Active",
          "Date of joining": new Date().toISOString().split('T')[0],
          "Employee Type": "Permanent"
        };
  
        console.log('Complete employee data:', completeEmployee);
  
        // Try the most common working endpoint with complete data
        try {
          const response = await fetch(`${apiDomain}/people/api/forms/employee/insertRecord`, {
            method: 'POST',
            headers: {
              'Authorization': `Zoho-oauthtoken ${accessToken}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              'inputData': JSON.stringify(completeEmployee)
            })
          });
  
          const responseText = await response.text();
          console.log('Complete data response:', responseText);
          
          let responseData: any = {};
          try {
            responseData = JSON.parse(responseText);
          } catch (parseError) {
            responseData = { rawResponse: responseText };
          }
  
          if (response.ok || responseData.status === 'success') {
            successfulCreation = {
              endpoint: 'Complete Employee Data',
              url: `${apiDomain}/people/api/forms/employee/insertRecord`,
              status: response.status,
              success: true,
              response: responseData,
              rawResponse: responseText,
              employeeId: responseData.result?.id || responseData.result?.pkId || 'success'
            };
          }
  
          const resultToAdd = successfulCreation || {
            endpoint: 'Complete Employee Data',
            url: `${apiDomain}/people/api/forms/employee/insertRecord`,
            status: response.status,
            success: false,
            response: responseData,
            rawResponse: responseText,
            employeeId: undefined as string | undefined
          };
  
          results.push(resultToAdd);
  
        } catch (error: any) {
          results.push({
            endpoint: 'Complete Employee Data',
            url: `${apiDomain}/people/api/forms/employee/insertRecord`,
            status: 'ERROR',
            success: false,
            error: error.message,
            employeeId: undefined as string | undefined
          });
        }
      }
  
      // Final response
      if (successfulCreation) {
        return Response.json({
          success: true,
          message: `Employee created successfully using: ${successfulCreation.endpoint}`,
          employeeId: successfulCreation.employeeId,
          workingMethod: successfulCreation,
          allResults: results
        });
      } else {
        return Response.json({
          success: false,
          message: 'All employee creation attempts failed',
          commonIssues: [
            'Required fields missing in your Zoho People form',
            'Form name might be different in your organization',
            'OAuth scopes may not include employee creation',
            'Zoho People employee module might not be configured'
          ],
          allResults: results
        }, { status: 400 });
      }
  
    } catch (error: any) {
      console.error('Error in employee creation test:', error);
      return Response.json({
        success: false,
        message: 'Internal server error during employee creation test',
        error: error.message
      }, { status: 500 });
    }
  }