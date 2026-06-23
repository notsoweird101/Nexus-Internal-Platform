// import { authA } from './init-firebase';

import { auth } from "../context/AuthContext";

// export const redirectToPortalB = async () => {
//     const user = authA.currentUser;
//     if (user) {
//       const idToken = await user.getIdToken();
//       const response = await fetch("http://localhost:3000/generate-custom-token", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json"
//         },
//         body: JSON.stringify({ idToken })
//       });
  
//       const { customToken } = await response.json();
  
//       // Redirect to Portal B with token
//       const redirectUrl = `http://localhost:3001?token=${customToken}`;
//       window.location.href = redirectUrl;
//     }
//   };


// export const redirectToPortalB = async () => {
//     console.log('redirectToPortalB triggered');  // Check if this is logged
  
//     const user = authA.currentUser;
//     if (user) {
//       const idToken = await user.getIdToken();
//       const response = await fetch("http://localhost:3000/generate-custom-token", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json"
//         },
//         body: JSON.stringify({ idToken })
//       });
  
//       // Log the response to check if it's valid JSON or an error page
//       const textResponse = await response.text(); 
//       console.log('Response:', textResponse);  // Log the raw response text
  
//       try {
//         const { customToken } = JSON.parse(textResponse);  // Parse it only if it's JSON
//         console.log(customToken); // Check if the custom token is being received
  
//         // Redirect to Portal B with token
//         const redirectUrl = `http://localhost:3001?customToken=${customToken}`;
//         console.log('Redirect URL:', redirectUrl); // Check the redirect URL
  
//         window.location.href = redirectUrl;
//       } catch (error) {
//         console.error('Error parsing JSON:', error);
//         alert('There was an error generating the token. Please try again.');
//       }
//     }
//   };
  

// export const redirectToPortalB = async () => {
//     console.log('redirectToPortalB triggered');  // Check if this is logged
  
//     const user = authA.currentUser;
//     if (user) {
//       const idToken = await user.getIdToken();
//       const response = await fetch("http://localhost:3000/generate-custom-token", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json"
//         },
//         body: JSON.stringify({ idToken })
//       });
  
//       // Log the status code and response text
//       const textResponse = await response.text(); 
//       console.log('Response Status:', response.status);
//       console.log('Response Text:', textResponse); // Log the full response text
  
//       try {
//         const { customToken } = JSON.parse(textResponse);  // Parse it only if it's JSON
//         console.log(customToken); // Check if the custom token is being received
  
//         // Redirect to Portal B with token
//         const redirectUrl = `http://localhost:3001?customToken=${customToken}`;
//         console.log('Redirect URL:', redirectUrl); // Check the redirect URL
  
//         window.location.href = redirectUrl;
//       } catch (error) {
//         console.error('Error parsing JSON:', error);
//         alert('There was an error generating the token. Please try again.');
//       }
//     }
//   };


export const redirectToPortalB = async () => {
    const user = auth.currentUser;
    if (user) {
      const idToken = await user.getIdToken();
      try {
        const response = await fetch("http://localhost:3000/generate-custom-token", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ idToken })
        });
  
        // Check if the response is ok (status code 200)
        if (!response.ok) {
          throw new Error('Failed to generate custom token');
        }
  
        // Try to parse the JSON response
        const data = await response.json();
  
        if (data?.customToken) {
          // Redirect to Project B portal with the token
          const redirectUrl = `http://localhost:3001?customToken=${data.customToken}`;
          window.location.href = redirectUrl;
        } else {
          throw new Error('Custom token not found in response');
        }
      } catch (error) {
        console.error("Error in trainee click handler:", error);
        alert("There was an error generating the token. Please try again.");
      }
    }
  };
  
  