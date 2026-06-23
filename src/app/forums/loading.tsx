"use client";

import Image from "next/image";
import { IoCodeWorking, IoHammerSharp, IoLogoElectron } from "react-icons/io5";
import { FiMessageSquare } from "react-icons/fi";
import {
  AiFillNotification,
  AiOutlineCoffee,
  AiFillTwitterSquare,
  AiFillSpotify,
  AiOutlineAliwangwang,
} from "react-icons/ai";
import { GiCardRandom, GiTrophyCup, GiCubes } from "react-icons/gi";
import { FaTools, FaBug, FaRegFileCode } from "react-icons/fa";
import {
  MdAddAPhoto,
  MdBuild,
  MdNewReleases,
  MdBugReport,
  MdArchitecture,
  MdCampaign,
  MdOutlineMovieCreation,
  MdBrandingWatermark,
} from "react-icons/md";
import { LuBrainCircuit } from "react-icons/lu";
import { BiSolidCool, BiSupport } from "react-icons/bi";
import { VscAzureDevops, VscReferences } from "react-icons/vsc";
import { PiBugDroidFill } from "react-icons/pi";
import aceicon from "../../../public/square-logo.png";
import { SiTestrail } from "react-icons/si";
import { GoTools } from "react-icons/go";
import { TbSocial } from "react-icons/tb";

const categoryIcons: Record<string, JSX.Element> = {
  general: <GiCubes size={24} />,
  ace: <Image src={aceicon} alt="Ace Icon" width={24} height={24} className="object-contain" />,
  fluxe: <IoHammerSharp size={24} />,
  engine: <FaTools size={24} />,
  teachMode: <IoLogoElectron size={24} />,
  engineering: <FaTools size={24} />,
  marketing: <MdAddAPhoto size={24} />,
};

const forumIconsByCategory: Record<string, Record<string, JSX.Element>> = {
  general: {
    "# announcements": <AiFillNotification size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# introductions": <AiOutlineAliwangwang size={24} />,
    "# news": <AiFillTwitterSquare size={24} />,
    "# random": <GiCardRandom size={24} />,
    "# suggestions": <AiFillSpotify size={24} />,
  },
  ace: {
    "# cool executions": <BiSolidCool size={24} />,
    "# dev build": <IoCodeWorking size={24} />,
    "# ideation": <LuBrainCircuit size={24} />,
    "# prod build": <MdBuild size={24} />,
    "# support": <BiSupport size={24} />,
    "# usecases": <MdNewReleases size={24} />,
  },
  fluxe: {
    "# bug report": <PiBugDroidFill size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  engine: {
    "# bug report": <FaBug size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  teachMode: {
    "# bug report": <MdBugReport size={24} />,
    "# discussions": <AiOutlineCoffee size={24} />,
    "# support": <BiSupport size={24} />,
  },
  engineering: {
    "# discussions": <AiOutlineCoffee size={24} />,
    "# devops": <VscAzureDevops size={24} />,
    "# testing": <SiTestrail size={24} />,
    "# architecture": <MdArchitecture size={24} />,
    "# tools": <GoTools size={24} />,
    "# code-reviews": <FaRegFileCode size={24} />,
  },
  marketing: {
    "# campaigns": <MdCampaign size={24} />,
    "# social-media": <TbSocial size={24} />,
    "# content-creation": <MdOutlineMovieCreation size={24} />,
    "# branding": <MdBrandingWatermark size={24} />,
    "# references": <VscReferences size={24} />,
    "# strategies": <GiTrophyCup size={24} />,
  },
};

export default function Loading() {
    return (
      <div className="max-h-[95vh] w-full from-[#1C1C1C] to-black text-white pt-8 px-4 md:px-10 font-manrope">
        <div className="md:min-w-6xl mx-auto border border-[#3a3a3a] rounded-md lg:min-w-8xl">
          <div className="bg-zinc-800/45 py-10 text-center border-b border-[#3a3a3a]">
            <div className="h-10 w-40 bg-zinc-700 animate-pulse rounded-md mx-auto"></div>
          </div>
  
          <div className="flex flex-col bg-zinc-800 max-h-[70vh] overflow-y-auto scrollbar-hide scrollbar-thumb-gray-600 scrollbar-track-gray-800">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="p-8 border-b border-zinc-800 animate-pulse">
                <div className="flex items-center gap-4 mb-8">
                  <div className="w-12 h-12 bg-zinc-700 rounded-xl"></div>
                  <div className="h-8 w-1/4 bg-zinc-700 rounded-md"></div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 md:grid-cols-2 gap-6">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div key={index} className="p-8 bg-zinc-900 border border-zinc-800 rounded-lg">
                      <div className="flex items-center gap-6">
                        <div className="w-16 h-16 bg-zinc-800 rounded-lg"></div>
                        <div className="flex-1">
                          <div className="h-6 bg-zinc-800 rounded-md w-3/4 mb-3"></div>
                          <div className="h-4 bg-zinc-800 rounded-md w-full"></div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  