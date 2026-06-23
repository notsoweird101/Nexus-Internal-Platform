import { cookies } from 'next/headers';
import { getIronSession } from 'iron-session';
import { SessionData, sessionOptions } from '@/app/lib/session-config';

type SessionDebugInfo = {
  exists: true;
  data: SessionData;
  isLoggedIn: boolean;
  userId: string;
  userType: string;
  email: string;
  name: string;
  expiresAt: string | number;
  expired: boolean;
  timeUntilExpiry: number;
} | {
  exists: false;
  error: string;
  data?: undefined;
};

async function getSessionDebugInfo(): Promise<SessionDebugInfo> {
  try {
    const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
    return {
      exists: true,
      data: session,
      isLoggedIn: session.isLoggedIn || false,
      userId: session.userId || 'not set',
      userType: session.userType || 'not set',
      email: session.email || 'not set',
      name: session.name || 'not set',
      expiresAt: session.expiresAt || 'not set',
      expired: session.expiresAt ? Date.now() > session.expiresAt : false,
      timeUntilExpiry: session.expiresAt ? Math.max(0, session.expiresAt - Date.now()) : 0,
    };
  } catch (error) {
    return {
      exists: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export default async function DebugSession() {
  const sessionInfo = await getSessionDebugInfo();
  const cookiesList = (await cookies()).getAll();

  return (
    <div className="p-8  mx-auto bg-gray-50 text-black w-[100vw] h-[100vh] overflow-y-scroll">
      <h1 className="text-3xl font-bold mb-6 text-gray-800">Session Debug Information</h1>
      
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow-md border">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Iron Session Data:</h2>
          <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto border">
            {JSON.stringify(sessionInfo, null, 2)}
          </pre>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md border">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">All Cookies:</h2>
          <pre className="bg-gray-100 p-4 rounded text-sm overflow-auto border">
            {JSON.stringify(
              cookiesList.map(cookie => ({
                cookieName: cookie.name,
                cookieValue: cookie.name === 'user-session' ? '[ENCRYPTED SESSION DATA]' : cookie.value,
              })), 
              null, 
              2
            )}
          </pre>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md border">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Current Time Information:</h2>
          <div className="space-y-2">
            <p><strong>Current Time:</strong> {new Date().toISOString()}</p>
            <p><strong>Timestamp:</strong> {Date.now()}</p>
            {sessionInfo.exists && sessionInfo.data.expiresAt && (
              <>
                <p><strong>Session Expires:</strong> {new Date(sessionInfo.data.expiresAt).toISOString()}</p>
                <p><strong>Time Until Expiry:</strong> {Math.floor(sessionInfo.timeUntilExpiry / 1000 / 60)} minutes</p>
              </>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md border">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Session Status:</h2>
          <div className="flex items-center space-x-4">
            <div className={`w-4 h-4 rounded-full ${sessionInfo.exists && sessionInfo.data?.isLoggedIn ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className={`font-medium ${sessionInfo.exists && sessionInfo.data?.isLoggedIn ? 'text-green-700' : 'text-red-700'}`}>
              {sessionInfo.exists && sessionInfo.data?.isLoggedIn ? 'Authenticated' : 'Not Authenticated'}
            </span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg shadow-md border">
          <h2 className="text-xl font-semibold mb-4 text-gray-700">Session Configuration:</h2>
          <div className="space-y-2">
            <p><strong>Cookie Name:</strong> {sessionOptions.cookieName}</p>
            <p><strong>HTTP Only:</strong> {sessionOptions.cookieOptions?.httpOnly ? 'Yes' : 'No'}</p>
            <p><strong>Secure:</strong> {sessionOptions.cookieOptions?.secure ? 'Yes' : 'No'}</p>
            <p><strong>Same Site:</strong> {sessionOptions.cookieOptions?.sameSite || 'Not set'}</p>
            <p><strong>Max Age:</strong> {sessionOptions.cookieOptions?.maxAge ?? 'undefined'} seconds</p>
            <p><strong>Path:</strong> {sessionOptions.cookieOptions?.path || '/'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
