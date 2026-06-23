"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import useReduxSelector from "../../../dump/hooks/useReduxSelector";
import { useAppDispatch } from "../../../dump/states/hooks";
import Button from "../../../dump/Button/Button";
import {useAuth} from "../../context/AuthContext"
import { setPostModal } from "@/dump/states/commentModal/slice";
export default function StartThread() {
  const {currentUser} = useAuth();
  console.log(currentUser)
  const dispatch = useAppDispatch();
  const { authUser, postModal, language } = useReduxSelector();
  return (
    
    <div className="hidden h-[70px] items-center gap-2 border-b px-3 sm:flex">
      <div id="avatar-start-thread" className="w-[36px] overflow-hidden rounded-full">
        <Link href={`/${authUser?.id}`}>
          <Image
            src={currentUser?.photoURL || "/default-avatar.png"}
            alt="profile"
            className="w-full object-cover"
            width={36}
            height={36}
          />
        </Link>
      </div>
      <button
        type="button"
        className="flex-[3] cursor-text pl-1 text-left text-[14px] font-light text-[#959494]"
        onClick={() => dispatch(setPostModal(!postModal))}
      >
        {language === "id" ? "Buat thread baru..." : "Start a thread..."}
      </button>
      <Button type="button" disabled onClick={(e) => e}>
        Post
      </Button>
    </div>
  );
}
