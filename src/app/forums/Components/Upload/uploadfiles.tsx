// 'use client';

// import { useState } from 'react';
// import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
// import { getDatabase, ref as dbRef, push } from 'firebase/database';
// import { app } from '../../utils/init-firebase';

// const storage = getStorage(app);
// const database = getDatabase(app);

// // Props should include user session (e.g., { type: 'ADMIN' })
// export default function FileUploader({
//     session,
//     categoryID,
//     selectedForum,
//   }: {
//     session: { type: string };
//     categoryID: string;
//     selectedForum: string;
//   }){
// const [file, setFile] = useState<File | null>(null);
//   const [uploading, setUploading] = useState(false);
//   const [message, setMessage] = useState('');

//   const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
//     if (e.target.files) {
//       const selectedFile = e.target.files[0];

//       // Check size limit for non-admins (10MB = 10 * 1024 * 1024)
//       if (session.type !== 'ADMIN' && selectedFile.size > 10 * 1024 * 1024) {
//         setMessage('File size exceeds 10MB limit for non-admin users.');
//         setFile(null);
//         return;
//       }

//       setFile(selectedFile);
//       setMessage('');
//     }
//   };

//   const handleUpload = async () => {
//     if (!file) {
//       setMessage('No file selected.');
//       return;
//     }

//     setUploading(true);
//     const storagePath = `uploads/${Date.now()}_${file.name}`;
//     const fileRef = storageRef(storage, storagePath);

//     try {
//       await uploadBytes(fileRef, file);
//       const downloadURL = await getDownloadURL(fileRef);

//       await push(dbRef(database, `post/${categoryID}/${selectedForum}`), {
//         name: file.name,
//         url: downloadURL,
//         uploadedAt: new Date().toISOString(),
//         uploadedBy: session.type,
//       });

//       setMessage('File uploaded successfully!');
//       setFile(null);
//     } catch (err) {
//       console.error(err);
//       setMessage('Upload failed.');
//     } finally {
//       setUploading(false);
//     }
//   };

//   return (
//     <div className="p-4 border rounded max-w-md mx-auto mt-6">
//       <h2 className="text-xl font-semibold mb-2">Upload File</h2>
//       <input type="file" onChange={handleFileChange} />
//       <button
//         onClick={handleUpload}
//         disabled={uploading}
//         className="mt-2 px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
//       >
//         {uploading ? 'Uploading...' : 'Upload'}
//       </button>
//       {message && <p className="mt-2 text-sm text-red-600">{message}</p>}
//     </div>
//   );
// }


'use client';

import { ChangeEvent } from 'react';

export default function FileUploader({
  file,
  setFile,
  session,
}: {
  file: File | null;
  setFile: (file: File | null) => void;
  session: { type: string };
}) {
  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setFile(e.target.files[0]);
    }
  };

  return (
    <div className=" font-manrope">
      <label className="block font-medium mb-2">Attach a file</label>
      <div className="flex items-center space-x-4">
        <label
          htmlFor="file-upload"
          className="cursor-pointer inline-flex items-center px-4 py-2 bg-slate-700 hover:bg-slate-800/50 text-[#f0f0f0] rounded shadow transition text-sm font-manrope"
        >
          Choose File
        </label>
        <input
          id="file-upload"
          type="file"
          onChange={handleFileChange}
          className="hidden"
        />
        {file && (
          <span className="text-sm text-gray-300 truncate max-w-xs font-manrope">
            {file.name}
          </span>
        )}
      </div>
    </div>
  );
}
