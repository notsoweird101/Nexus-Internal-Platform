// lib/zoho-auth.ts
export interface ZohoTokens {
    access_token: string;
    refresh_token: string;
    expires_in: number;
    token_type: string;
  }
  
  export interface ZohoEmployee {
    employeeId?: string;
    emailId: string;
    firstName: string;
    lastName?: string;
    role: string;
    department: string;
    employeeStatus: 'Active' | 'Inactive';
    dateOfJoining?: string;
  }
  
  class ZohoAuth {
    private clientId: string;
    private clientSecret: string;
    private redirectUri: string;
    private scope: string;
    private organizationId: string;
    private baseUrl: string = 'https://accounts.zoho.com';
    private apiUrl: string = 'https://people.zoho.com';
  
    constructor() {
      this.clientId = process.env.ZOHO_CLIENT_ID!;
      this.clientSecret = process.env.ZOHO_CLIENT_SECRET!;
      this.redirectUri = process.env.ZOHO_REDIRECT_URI!;
      this.scope = process.env.ZOHO_SCOPE!;
      this.organizationId = '60042500418';
    }
  
    // Step 1: Generate authorization URL
    getAuthUrl(): string {
      const params = new URLSearchParams({
        scope: this.scope,
        client_id: this.clientId,
        response_type: 'code',
        redirect_uri: this.redirectUri,
        access_type: 'offline',
      });
  
      return `${this.baseUrl}/oauth/v2/auth?${params.toString()}`;
    }
  
    // Step 2: Exchange authorization code for tokens
    async getTokens(authCode: string): Promise<ZohoTokens> {
      const response = await fetch(`${this.baseUrl}/oauth/v2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          client_id: this.clientId,
          client_secret: this.clientSecret,
          redirect_uri: this.redirectUri,
          code: authCode,
        }),
      });
  
      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token exchange failed: ${error}`);
      }
  
      return await response.json();
    }
  
    // Step 3: Refresh access token
    async refreshToken(refreshToken: string): Promise<ZohoTokens> {
      const response = await fetch(`${this.baseUrl}/oauth/v2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          client_id: this.clientId,
          client_secret: this.clientSecret,
          refresh_token: refreshToken,
        }),
      });
  
      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Token refresh failed: ${error}`);
      }
  
      return await response.json();
    }
  
    // Step 4: Create employee record in Zoho People (no user account)
    async createEmployee(accessToken: string, employeeData: ZohoEmployee): Promise<any> {
      // Create employee record only - no user account
      const response = await fetch(
        `${this.apiUrl}/api/forms/employee/insertRecord`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Zoho-oauthtoken ${accessToken}`,
          },
          body: JSON.stringify({
            ...employeeData,
            // Explicitly set that this is just an employee record, not a user account
            isUserAccount: false,
            accountStatus: 'Employee Record Only'
          }),
        }
      );
  
      if (!response.ok) {
        const error = await response.text();
        console.error('Zoho API Error:', error);
        throw new Error(`Employee creation failed: ${response.status} - ${error}`);
      }
  
      return await response.json();
    }
  
    // Helper: Map your user types to Zoho People roles
    mapUserTypeToRole(userType: string): string {
      const roleMapping: { [key: string]: string } = {
        'Domain Expert': 'Domain Expert',
        'Domain Expert TL': 'Domain Expert Team Lead',
        'ADMIN': 'Administrator',
        'In-House Team': 'In-House Team Member',
        'In-House Team TL': 'In-House Team Lead',
        'Agent Trainer': 'Agent Trainer',
        'Agent Trainer TL': 'Agent Trainer Team Lead',
        'General Agents': 'General Agent',
      };
      return roleMapping[userType] || 'Employee';
    }
  
    // Helper: Map your projects to Zoho People departments
    mapProjectToDepartment(project: string): string {
      const departmentMapping: { [key: string]: string } = {
        'Legacy': 'Legacy Team',
        'Arrow': 'Arrow Team',
      };
      return departmentMapping[project] || 'General';
    }
  }
  
  export default ZohoAuth;