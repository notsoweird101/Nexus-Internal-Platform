"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import TooltipPortal from "../TooltipPortal/tooltipPortal";

interface Server {
    id: string;
    name: string;
    photoURL?: string;
    initials?: string;
    memberIds: string[];
    channels?: {
        [category: string]: {
            [channelId: string]: {
                channel_name: string;
                channel_private: string;
                channel_type: string;
                members: string[];
            };
        };
    }[];
}

export default function ServerIcon({
    server,
    isCurrentUserMember,
    userType,
    userEmail,
}: {
    server: Server;
    isCurrentUserMember: boolean;
    userType: string | null;
    userEmail: string | null;
}) {
    const [isHovering, setIsHovering] = useState(false);
    const [generalChannelId, setGeneralChannelId] = useState<string | null>(null);
    const iconRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!server.channels || !Array.isArray(server.channels)) return;

        for (const categoryObj of server.channels) {
            const categoryName = Object.keys(categoryObj)[0];
            const categoryChannels = categoryObj[categoryName];

            for (const [channelId, channelData] of Object.entries(categoryChannels)) {
                if (channelData.channel_name?.toLowerCase() === "general") {
                    setGeneralChannelId(channelId);
                    return;
                }
            }
        }
    }, [server.channels]);

    const displayIcon = server.photoURL
        ? null
        : server.initials
            ? server.initials
            : server.name.slice(0, 3).toUpperCase();

    return (
        <motion.div
            ref={iconRef}
            className="relative flex items-center justify-center"
            onMouseEnter={() => setIsHovering(true)}
            onMouseLeave={() => setIsHovering(false)}
        >
            {generalChannelId ? (
                <Link href={`/chat/${server.id}/${generalChannelId}`}>
                    <motion.div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white text-xl bg-zinc-700 overflow-hidden cursor-pointer">
                        {server.photoURL ? (
                            <img src={server.photoURL} alt="server icon" className="w-full h-full object-cover" />
                        ) : (
                            displayIcon
                        )}
                    </motion.div>
                </Link>
            ) : (
                <div className="w-12 h-12 bg-zinc-700 rounded-2xl flex items-center justify-center text-white text-xl">
                    {displayIcon}
                </div>
            )}

            {isHovering && (
                <TooltipPortal targetRef={iconRef}>
                    {server.name.length > 20 ? server.name.slice(0, 20) + "..." : server.name}
                </TooltipPortal>
            )}
        </motion.div>
    );
}
