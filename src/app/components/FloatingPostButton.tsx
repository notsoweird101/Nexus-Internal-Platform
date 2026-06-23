'use client';

import { useState } from 'react';
import { IoCreateOutline } from 'react-icons/io5';

export default function FloatingPostButton() {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <button
                onClick={() => setIsOpen(true)}
                className="w-screen bottom-6 right-6 z-50 bg-blue-600 text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition"
                aria-label="Create Post"
            >
                <IoCreateOutline className="text-3xl" />
            </button>

        </>
    );
}
