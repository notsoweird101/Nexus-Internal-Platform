// analytics/api/metabase/route.ts
import { NextRequest, NextResponse } from 'next/server';

const METABASE_CONFIG = {
  url: 'https://primal-log.metabaseapp.com',
  username: 'aditya.verma@softage.ai',
  password: 'HARI@bol1234'
};

interface MetabaseResponse {
  data: {
    rows: any[];
    cols: Array<{ name: string; display_name: string }>;
  };
}

class MetabaseAPI {
  private sessionToken: string | null = null;
  private tokenExpiry: number | null = null;

  private async getSessionToken(): Promise<string> {
    // Check if we have a valid token
    if (this.sessionToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      console.log('Using cached session token');
      console.log(this.sessionToken);
      return this.sessionToken;
    }


    try {
      console.log('Authenticating with Metabase...');
      const authUrl = `${METABASE_CONFIG.url}/api/session`;
      console.log('Auth URL:', authUrl);
      
      const response = await fetch(authUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          username: METABASE_CONFIG.username,
          password: METABASE_CONFIG.password,
        }),
      });

      console.log('Auth response status:', response.status);
      console.log('Auth response headers:', Object.fromEntries(response.headers.entries()));
      
      // Check if response is HTML (error page)
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('text/html')) {
        const htmlText = await response.text();
        console.error('Received HTML instead of JSON for auth:', htmlText.substring(0, 500));
        throw new Error('Metabase returned HTML instead of JSON - check URL and credentials');
      }
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Auth error response:', errorText);
        throw new Error(`Authentication failed: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      console.log('Auth successful, got session data:', Object.keys(data));
      
      if (!data.id) {
        console.error('Auth response data:', data);
        throw new Error('No session token received from Metabase');
      }
      
      this.sessionToken = data.id;
      // Set token expiry to 14 hours from now
      this.tokenExpiry = Date.now() + (14 * 60 * 60 * 1000);
      
      console.log('Session token set, expires at:', new Date(this.tokenExpiry));
      return data.id;
    } catch (err) {
      console.error('Metabase authentication error details:', err);
      this.sessionToken = null;
      this.tokenExpiry = null;
      throw new Error(`Failed to authenticate with Metabase: ${err}`);
    }
  }

  async fetchQuestionData(questionId: string): Promise<MetabaseResponse> {
    try {
      console.log(`Fetching question ${questionId}...`);
      const sessionToken = await this.getSessionToken();
      
      // First, let's try to get the card info to make sure it exists
      const cardInfoUrl = `${METABASE_CONFIG.url}/api/card/${questionId}`;
      console.log('Checking card info at:', cardInfoUrl);
      
      const cardInfoResponse = await fetch(cardInfoUrl, {
        method: 'GET',
        headers: {
          'X-Metabase-Session': sessionToken,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      });

      console.log('Card info response status:', cardInfoResponse.status);
      
      if (!cardInfoResponse.ok) {
        const errorText = await cardInfoResponse.text();
        console.error('Card info error:', errorText);
        throw new Error(`Question ${questionId} not found or not accessible: ${cardInfoResponse.status}`);
      }

      const cardInfo = await cardInfoResponse.json();
      console.log('Card info retrieved:', cardInfo.name || 'Unnamed card');
      
      // Now fetch the actual data using the query endpoint
      const queryUrl = `${METABASE_CONFIG.url}/api/card/${questionId}/query`;
      console.log('Fetching data from:', queryUrl);
      
      const response = await fetch(queryUrl, {
        method: 'POST',
        headers: {
          'X-Metabase-Session': sessionToken,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}), // Empty body for basic query
      });

      console.log('Query response status:', response.status);
      console.log('Query response headers:', Object.fromEntries(response.headers.entries()));

      // Check if response is HTML (error page)
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('text/html')) {
        const htmlText = await response.text();
        console.error('Received HTML instead of JSON for query:', htmlText.substring(0, 500));
        throw new Error('Metabase returned HTML instead of JSON - possible authentication or permission issue');
      }

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Query error response:', errorText);
        
        // If unauthorized, clear token and retry once
        if (response.status === 401) {
          console.log('Token expired, retrying with new token...');
          this.sessionToken = null;
          this.tokenExpiry = null;
          
          const retryToken = await this.getSessionToken();
          const retryResponse = await fetch(queryUrl, {
            method: 'POST',
            headers: {
              'X-Metabase-Session': retryToken,
              'Accept': 'application/json',
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({}),
          });
          
          if (!retryResponse.ok) {
            const retryErrorText = await retryResponse.text();
            console.error('Retry error response:', retryErrorText);
            throw new Error(`Failed to fetch data after retry: ${retryResponse.status} ${retryResponse.statusText}`);
          }
          
          const retryData = await retryResponse.json();
          console.log('Retry successful, got data with', retryData.data?.rows?.length || 0, 'rows');
          return retryData;
        }
        
        throw new Error(`Failed to fetch data: ${response.status} ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      
      // Validate the response structure
      if (!data.data || !Array.isArray(data.data.rows) || !Array.isArray(data.data.cols)) {
        console.error('Invalid response structure:', data);
        throw new Error('Invalid response structure from Metabase');
      }
      
      console.log('Successfully fetched data with', data.data.rows.length, 'rows');
      console.log('Columns:', data.data.cols.map((col: any) => col.name));
      console.log('Sample row:', data.data.rows[0]);
      
      return data;
    } catch (err) {
      console.error('Metabase fetch error details:', err);
      throw new Error(`Failed to fetch Metabase data: ${err}`);
    }
  }

  // Method to test connection
  async testConnection(): Promise<boolean> {
    try {
      const token = await this.getSessionToken();
      console.log('Connection test successful, token length:', token.length);
      return true;
    } catch (err) {
      console.error('Connection test failed:', err);
      return false;
    }
  }
}

const metabaseAPI = new MetabaseAPI();

export async function POST(request: NextRequest) {
  try {
    const { questionId, testConnection } = await request.json();
    
    // Handle connection test
    if (testConnection) {
      console.log('Testing Metabase connection...');
      const isConnected = await metabaseAPI.testConnection();
      return NextResponse.json({ 
        connected: isConnected,
        message: isConnected ? 'Connection successful' : 'Connection failed'
      });
    }
    
    if (!questionId) {
      return NextResponse.json(
        { error: 'Question ID is required' },
        { status: 400 }
      );
    }

    // Validate question ID is numeric
    if (!/^\d+$/.test(questionId.toString())) {
      return NextResponse.json(
        { error: 'Question ID must be a number' },
        { status: 400 }
      );
    }

    console.log(`API Route: Fetching data for question ID: ${questionId}`);
    const data = await metabaseAPI.fetchQuestionData(questionId.toString());
    
    console.log('API Route: Successfully fetched data');
    return NextResponse.json(data);
    
  } catch (error) {
    console.error('API Route Error:', error);
    
    // Provide more specific error messages
    let errorMessage = 'Failed to fetch Metabase data';
    let statusCode = 500;
    
    if (error instanceof Error) {
      if (error.message.includes('HTML instead of JSON')) {
        errorMessage = 'Authentication failed - check Metabase credentials and URL';
        statusCode = 401;
      } else if (error.message.includes('not found')) {
        errorMessage = 'Question not found or not accessible';
        statusCode = 404;
      } else {
        errorMessage = error.message;
      }
    }
    
    return NextResponse.json(
      { 
        error: errorMessage,
        details: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      },
      { status: statusCode }
    );
  }
}

export async function GET() {
  return NextResponse.json(
    { 
      message: 'Metabase API endpoint. Use POST with questionId.',
      config: {
        url: METABASE_CONFIG.url,
        username: METABASE_CONFIG.username,
        // Don't expose password in response
      }
    },
    { status: 200 }
  );
}