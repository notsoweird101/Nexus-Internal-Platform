import React, { useState, useEffect, useRef } from 'react';
import { IoTimeOutline, IoCalendarOutline, IoChevronDown, IoClose } from 'react-icons/io5';
import { MdSchedule } from 'react-icons/md';
import { motion, AnimatePresence } from 'framer-motion';

interface SchedulePostProps {
  onSchedule: (scheduledTime: Date | null) => void;
  initialSchedule?: Date | null;
}

export default function SchedulePost({ onSchedule, initialSchedule = null }: SchedulePostProps) {
  const [showScheduleOptions, setShowScheduleOptions] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(
    initialSchedule 
      ? formatDateForInput(initialSchedule) 
      : formatDateForInput(new Date())
  );
  const [selectedTime, setSelectedTime] = useState<string>(
    initialSchedule 
      ? formatTimeForInput(initialSchedule) 
      : formatTimeForInput(addMinutes(new Date(), 30))
  );
  const [isScheduled, setIsScheduled] = useState(!!initialSchedule);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Handle click outside to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current && 
        !containerRef.current.contains(event.target as Node) &&
        showScheduleOptions
      ) {
        setShowScheduleOptions(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showScheduleOptions]);

  function formatDateForInput(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  function formatTimeForInput(date: Date): string {
    return date.toTimeString().slice(0, 5);
  }

  function addMinutes(date: Date, minutes: number): Date {
    return new Date(date.getTime() + minutes * 60000);
  }

  const quickOptions = [
    { label: 'Tomorrow morning', date: addDays(new Date(), 1, 9, 0) },
    { label: 'Tomorrow afternoon', date: addDays(new Date(), 1, 14, 0) },
    { label: 'Monday morning', date: getNextDayOfWeek(1, 9, 0) },
    { label: 'Next week', date: addDays(new Date(), 7, new Date().getHours(), new Date().getMinutes()) },
  ];

  function getNextDayOfWeek(dayOfWeek: number, hours: number, minutes: number): Date {
    const result = new Date();
    result.setDate(result.getDate() + (dayOfWeek + 7 - result.getDay()) % 7);
    result.setHours(hours, minutes, 0, 0);
    
    if (result <= new Date()) {
      result.setDate(result.getDate() + 7);
    }
    
    return result;
  }

  function addDays(date: Date, days: number, hours: number, minutes: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    result.setHours(hours, minutes, 0, 0);
    return result;
  }

  const handleSchedulePost = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    const dateTime = new Date(`${selectedDate}T${selectedTime}`);
    
    if (dateTime <= new Date()) {
      alert('Please select a future date and time');
      return;
    }
    
    onSchedule(dateTime);
    setIsScheduled(true);
    setShowScheduleOptions(false);
  };

  const handleCancelSchedule = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    onSchedule(null);
    setIsScheduled(false);
    setShowScheduleOptions(false);
  };

  const handleQuickOption = (e: React.MouseEvent, date: Date) => {
    e.preventDefault();
    e.stopPropagation();
    
    setSelectedDate(formatDateForInput(date));
    setSelectedTime(formatTimeForInput(date));
    onSchedule(date);
    setIsScheduled(true);
    setShowScheduleOptions(false);
  };

  const handleDropdownClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowScheduleOptions(prev => !prev);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>, setter: (value: string) => void) => {
    e.preventDefault();
    e.stopPropagation();
    setter(e.target.value);
  };

  const handleCloseDropdown = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setShowScheduleOptions(false);
  };

  return (
    <div className="relative h-10" ref={containerRef}>
      {/* Schedule Button */}
      {!isScheduled ? (
        <button
          ref={buttonRef}
          type="button"
          onClick={handleDropdownClick}
          className=" text-zinc-100 rounded-lg h-full flex items-center justify-center px-2 transition-all duration-200"
          aria-label="Toggle schedule dropdown"
        >
          <IoChevronDown 
            size={20} 
            className={`transform transition-transform duration-300 ${
              showScheduleOptions ? "rotate-180" : "rotate-0"
            }`}
          />
        </button>
      ) : (
        <div className="flex items-center gap-2 px-2 py-2  rounded-lg text-zinc-100 text-sm h-full">
          <MdSchedule className="text-base text-zinc-300" />
          <span className="text-xs">
            {new Date(`${selectedDate}T${selectedTime}`).toLocaleString(
              undefined,
              {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              }
            )}
          </span>
          <button
            type="button"
            onClick={handleCancelSchedule}
            className="ml-1 text-zinc-400 transition-colors"
            title="Cancel scheduling"
          >
            <IoClose size={14} />
          </button>
        </div>
      )}

      {/* Schedule Options Dropdown - No hover effects */}
      <AnimatePresence>
        {showScheduleOptions && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="absolute bottom-full right-0 mb-2 w-80 bg-zinc-900/98 backdrop-blur-md border border-zinc-700/50 rounded-lg shadow-2xl overflow-hidden z-[9999]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 relative">
              {/* Close button in top-right corner */}
              <button
                type="button"
                onClick={handleCloseDropdown}
                className="absolute top-3 right-3 text-zinc-400 transition-colors"
                title="Close scheduling"
              >
                <IoClose size={18} />
              </button>

              <h3 className="text-zinc-100 font-medium mb-4 flex items-center gap-2 pr-6">
                <MdSchedule className="text-zinc-300" />
                Schedule post
              </h3>

              {/* Date and Time Inputs */}
              <div className="flex gap-3 mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 text-sm text-zinc-400">
                    <IoCalendarOutline size={16} />
                    <span>Date</span>
                  </div>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => handleInputChange(e, setSelectedDate)}
                    min={formatDateForInput(new Date())}
                    className="w-full bg-zinc-800/60 border border-zinc-700/50 rounded-lg px-3 py-2 text-zinc-100 text-sm focus:border-zinc-600 focus:outline-none transition-colors"
                  />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2 text-sm text-zinc-400">
                    <IoTimeOutline size={16} />
                    <span>Time</span>
                  </div>
                  <input
                    type="time"
                    value={selectedTime}
                    onChange={(e) => handleInputChange(e, setSelectedTime)}
                    className="w-full bg-zinc-800/60 border border-zinc-700/50 rounded-lg px-3 py-2 text-zinc-100 text-sm focus:border-zinc-600 focus:outline-none transition-colors"
                  />
                </div>
              </div>

              {/* Quick Options */}
              <div className="space-y-2 mb-4">
                <p className="text-sm text-zinc-400 mb-2">Quick options</p>
                {quickOptions.map((option, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={(e) => handleQuickOption(e, option.date)}
                    className="w-full text-left px-3 py-2 bg-zinc-800/40 text-zinc-300 rounded-lg transition-all duration-200 text-sm border border-zinc-700/30"
                  >
                    <div className="font-medium">{option.label}</div>
                    <div className="text-xs text-zinc-500 mt-1">
                      {option.date.toLocaleString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </div>
                  </button>
                ))}
              </div>

              {/* Schedule Button */}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSchedulePost}
                  className="px-4 py-2 bg-zinc-800/60 text-zinc-100 rounded-lg text-sm transition-all duration-200 border border-zinc-700/50"
                >
                  Schedule
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
