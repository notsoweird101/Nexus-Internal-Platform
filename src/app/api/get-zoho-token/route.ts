// app/api/get-zoho-tokens/route.ts

import { doc, getDoc } from 'firebase/firestore';
import { db as firestore } from '../../utils/init-firebase';

export async function GET() {
  try {
    console.log('Fetching Zoho tokens from Firestore...');
    
    const docRef = doc(firestore, 'zoho-config', 'zoho-config');
    const docSnap = await getDoc(docRef);
    
    if (docSnap.exists()) {
      const data = docSnap.data();
      console.log('Document data:', data);
      
      // Based on your screenshot, the structure is:
      // - lastUpdated: "2025-06-17T09:39:41.968Z"
      // - tokens: { access_token, api_domain, expires_at, refresh_token, scope, etc. }
      // - updatedBy: "-ORoUv0SPqFdwLLXMUm8"
      
      if (data.tokens) {
        console.log('✅ Zoho tokens found');
        console.log('Token info:', {
          api_domain: data.tokens.api_domain,
          scope: data.tokens.scope,
          expires_at: data.tokens.expires_at,
          hasAccessToken: !!data.tokens.access_token
        });
        
        return Response.json({
          success: true,
          tokens: data.tokens,
          lastUpdated: data.lastUpdated,
          updatedBy: data.updatedBy
        });
      } else {
        console.log('❌ No tokens field found in document');
        return Response.json({
          success: false,
          message: 'No tokens found in Firestore document',
          documentData: data
        }, { status: 404 });
      }
    } else {
      console.log('❌ Document does not exist');
      return Response.json({
        success: false,
        message: 'Zoho configuration document not found'
      }, { status: 404 });
    }
    
  } catch (error: any) {
    console.error('Error fetching Zoho tokens:', error);
    return Response.json({
      success: false,
      message: 'Error fetching Zoho tokens',
      error: error.message
    }, { status: 500 });
  }
}