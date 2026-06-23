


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
