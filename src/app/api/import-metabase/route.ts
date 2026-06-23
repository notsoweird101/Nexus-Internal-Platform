// app/api/import-metabase/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { initializeFirebaseAdmin } from '@/app/lib/firebase-admin'; // Adjust path to your admin file

export async function POST(request: NextRequest) {
  try {
    console.log('Starting Metabase import...');

    // Initialize Firebase Admin using your existing setup
    const admin = initializeFirebaseAdmin();
    const db = admin.firestore();

    // Fetch CSV from Metabase (server-side, no CORS issue)
    const response = await fetch('https://general-agents.metabaseapp.com/public/question/46af9730-1790-4c98-825b-334c1707ad2b.csv');
    
    if (!response.ok) {
      throw new Error(`Metabase fetch failed: ${response.status}`);
    }

    const csvText = await response.text();
    const lines = csvText.split('\n');
    
    const workSessionsRef = db.collection('work_sessions');
    
    let batch = db.batch();
    let batchCount = 0;
    let totalImported = 0;

    // Process each line (skip header)
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = line.split(',').map(val => val.replace(/"/g, ''));
      
      if (values.length < 7) continue;

      const docData = {
        email_address: values[0] || '',
        work_date: values[1] || '',
        first_recording_time_ist: values[2] || '',
        last_recording_time_ist: values[3] || '',
        working_hours: parseFloat(values[4]) || 0,
        total_recording_mins: parseInt(values[5]) || 0,
        total_recordings: parseInt(values[6]) || 0,
        date_index: values[1] || '',
        imported_at: admin.firestore.Timestamp.now()
      };

      const emailHash = (values[0] || '').replace(/[@.]/g, '_');
      const docId = `${values[1]}_${emailHash}`;
      
      const docRef = workSessionsRef.doc(docId);
      batch.set(docRef, docData, { merge: true });
      batchCount++;
      totalImported++;

      // Commit batch every 500 documents
      if (batchCount >= 500) {
        console.log(`Processed ${totalImported} records...`);
        await batch.commit();
        batch = db.batch();
        batchCount = 0;
      }
    }

    // Commit remaining documents
    if (batchCount > 0) {
      await batch.commit();
    }

    console.log(`✅ Import completed: ${totalImported} records`);
    
    return NextResponse.json({ 
      success: true, 
      imported: totalImported,
      message: `Successfully imported ${totalImported} work session records`
    });

  } catch (error) {
    console.error('❌ Import failed:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Import failed', 
        message: (error as Error).message 
      },
      { status: 500 }
    );
  }
}
