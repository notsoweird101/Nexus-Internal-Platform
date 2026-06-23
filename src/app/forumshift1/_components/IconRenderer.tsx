import React from 'react';
/* ----------------------------- React-icon imports ------------------------- */
import {
  IoCodeWorking, IoCreateOutline, IoHammerSharp, IoLogoElectron,
} from 'react-icons/io5';
import { FiMessageSquare } from 'react-icons/fi';
import {
  AiFillNotification, AiOutlineCoffee, AiFillTwitterSquare,
  AiFillSpotify, AiOutlineAliwangwang,
} from 'react-icons/ai';
import { GiCardRandom, GiTrophyCup, GiCubes } from 'react-icons/gi';
import { FaTools, FaBug, FaRegFileCode } from 'react-icons/fa';
import {
  MdAddAPhoto, MdBuild, MdNewReleases, MdBugReport,
  MdArchitecture, MdCampaign, MdOutlineMovieCreation, MdBrandingWatermark,
} from 'react-icons/md';
import { LuBrainCircuit } from 'react-icons/lu';
import { BiSolidCool, BiSupport } from 'react-icons/bi';
import { VscAzureDevops, VscReferences } from 'react-icons/vsc';
import { PiBugDroidFill } from 'react-icons/pi';
import { SiTestrail } from 'react-icons/si';
import { GoTools } from 'react-icons/go';
import { TbSocial } from 'react-icons/tb';

import { IconConfig, AvailableIconName } from '../_types/forums';

/* -------------------------------------------------------------------------- */
/*  Component map                                                             */
/* -------------------------------------------------------------------------- */
const MAP = {
  IoCodeWorking, IoCreateOutline, IoHammerSharp, IoLogoElectron,
  FiMessageSquare,
  AiFillNotification, AiOutlineCoffee, AiFillTwitterSquare,
  AiFillSpotify, AiOutlineAliwangwang,
  GiCardRandom, GiTrophyCup, GiCubes,
  FaTools, FaBug, FaRegFileCode,
  MdAddAPhoto, MdBuild, MdNewReleases, MdBugReport,
  MdArchitecture, MdCampaign, MdOutlineMovieCreation, MdBrandingWatermark,
  LuBrainCircuit,
  BiSolidCool, BiSupport,
  VscAzureDevops, VscReferences,
  PiBugDroidFill,
  SiTestrail,
  GoTools,
  TbSocial,
} as const;

/* -------------------------------------------------------------------------- */
export function IconRenderer({ config, className }: { config: IconConfig; className?: string }) {
  const { iconName, size = 24, color = '#71717A' } = config;
  const Comp = MAP[iconName as AvailableIconName] || FiMessageSquare;
  return <Comp size={size} color={color} className={className} />;
}
