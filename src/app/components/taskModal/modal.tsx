// "use client";

// import { useState } from "react";
// import { X, Pencil } from "lucide-react";

// export default function TaskModal({ task, onClose, assignedUsers = [], assignedOperations = [], onEdit }) {
//   const [isEditingName, setIsEditingName] = useState(false);
//   const [isEditing, setIsEditing] = useState(false);
//   const [taskName, setTaskName] = useState(task.name || "");
//   const [description, setDescription] = useState(task.description || "");
//   const [startDate, setStartDate] = useState(task.startDate || "");
//   const [deadline, setDeadline] = useState(task.deadline || "");

//   const handleNameKeyDown = (e) => {
//     if (e.key === "Enter") {
//       setIsEditingName(false);
//       if (onEdit) onEdit({ ...task, name: taskName, description, startDate, deadline });
//     } else if (e.key === "Escape") {
//       setTaskName(task.name || "");
//       setIsEditingName(false);
//     }
//   };

//   const handleSave = () => {
//     if (onEdit) {
//       onEdit({ ...task, name: taskName, description, startDate, deadline });
//     }
//     setIsEditing(false);
//     setIsEditingName(false);
//   };

//   const handleCancel = () => {
//     setIsEditing(false);
//     setTaskName(task.name || "");
//     setDescription(task.description || "");
//     setStartDate(task.startDate || "");
//     setDeadline(task.deadline || "");
//   };

//   return (
//     <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
//       <div className="bg-zinc-900 rounded-lg w-[90%] max-w-xl p-6 text-white relative">
//         <button className="absolute top-4 right-4" onClick={onClose}>
//           <X className="text-white" />
//         </button>

//         {isEditingName ? (
//           <input
//             value={taskName}
//             onChange={(e) => setTaskName(e.target.value)}
//             onKeyDown={handleNameKeyDown}
//             onBlur={() => setIsEditingName(false)}
//             autoFocus
//             className="w-full text-2xl font-bold mb-4 bg-transparent border-b border-white"
//           />
//         ) : (
//           <h2
//             className="text-2xl font-bold mb-4 flex items-center gap-2 cursor-pointer hover:underline"
//             onDoubleClick={() => setIsEditingName(true)}
//           >
//             {taskName || "Task Name"}
//           </h2>
//         )}

//         {!isEditing ? (
//           <>
//             <p className="mb-4 text-sm text-gray-300">{description || "No description provided."}</p>
//             <p className="mb-2"><strong>Start Date:</strong> {startDate || "Not set"}</p>
//             <p className="mb-4"><strong>Deadline:</strong> {deadline || "Not set"}</p>

//             <div className="flex gap-4">
//               <button
//                 onClick={() => setIsEditing(true)}
//                 className="flex items-center gap-1 bg-zinc-700 hover:bg-zinc-600 px-4 py-2 rounded"
//               >
//                 <Pencil size={16} /> Edit
//               </button>
//             </div>
//           </>
//         ) : (
//           <>
//             <div className="mb-4">
//               <label className="block mb-1 text-sm">Description</label>
//               <textarea
//                 value={description}
//                 onChange={(e) => setDescription(e.target.value)}
//                 className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
//               />

//               <label className="block mb-1 text-sm">Start Date</label>
//               <input
//                 type="date"
//                 value={startDate}
//                 onChange={(e) => setStartDate(e.target.value)}
//                 className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
//               />

//               <label className="block mb-1 text-sm">Deadline</label>
//               <input
//                 type="date"
//                 value={deadline}
//                 onChange={(e) => setDeadline(e.target.value)}
//                 className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
//               />
//             </div>

//             <div className="flex gap-4">
//               <button
//                 onClick={handleSave}
//                 className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded"
//               >
//                 Save
//               </button>
//               <button
//                 onClick={handleCancel}
//                 className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded"
//               >
//                 Cancel
//               </button>
//             </div>
//           </>
//         )}

//         <div className="mt-6">
//           <strong>Assigned Users:</strong>
//           <div className="flex flex-wrap gap-2 mt-2">
//             {assignedUsers.length > 0 ? assignedUsers.map((user, idx) => (
//               <span key={idx} className="bg-blue-700/40 px-2 py-1 rounded text-sm">{user}</span>
//             )) : <span className="text-gray-400 text-sm">None</span>}
//           </div>
//         </div>

//         <div className="mt-6">
//           <strong>Assigned Operations:</strong>
//           <div className="flex flex-wrap gap-2 mt-2">
//             {assignedOperations.length > 0 ? assignedOperations.map((op, idx) => (
//               <span key={idx} className="bg-green-700/40 px-2 py-1 rounded text-sm">{op}</span>
//             )) : <span className="text-gray-400 text-sm">None</span>}
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }


import { useState } from "react";
import { X, Pencil } from "lucide-react";

interface Task {
  name: string;
  description: string;
  startDate: string;
  deadline: string;
}

export default function TaskModal({
  task,
  onClose,
  assignedUsers = [],
  assignedOperations = [],
  onEdit,
}: {
  task: Task;
  onClose: () => void;
  assignedUsers?: string[];
  assignedOperations?: string[];
  onEdit: (task: Task) => void;
}) {
  const [isEditingName, setIsEditingName] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [taskName, setTaskName] = useState(task.name || "");
  const [description, setDescription] = useState(task.description || "");
  const [startDate, setStartDate] = useState(task.startDate || "");
  const [deadline, setDeadline] = useState(task.deadline || "");

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      setIsEditingName(false);
      if (onEdit) onEdit({ ...task, name: taskName, description, startDate, deadline });
    } else if (e.key === "Escape") {
      setTaskName(task.name || "");
      setIsEditingName(false);
    }
  };

  const handleSave = () => {
    if (onEdit) {
      onEdit({ ...task, name: taskName, description, startDate, deadline });
    }
    setIsEditing(false);
    setIsEditingName(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setTaskName(task.name || "");
    setDescription(task.description || "");
    setStartDate(task.startDate || "");
    setDeadline(task.deadline || "");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="bg-zinc-900 rounded-lg w-[90%] max-w-xl p-6 text-white relative">
        <button className="absolute top-4 right-4" onClick={onClose}>
          <X className="text-white" />
        </button>

        {isEditingName ? (
          <input
            value={taskName}
            onChange={(e) => setTaskName(e.target.value)}
            onKeyDown={handleNameKeyDown}
            onBlur={() => setIsEditingName(false)}
            autoFocus
            className="w-full text-2xl font-bold mb-4 bg-transparent border-b border-white"
          />
        ) : (
          <h2
            className="text-2xl font-bold mb-4 flex items-center gap-2 cursor-pointer hover:underline"
            onDoubleClick={() => setIsEditingName(true)}
          >
            {taskName || "Task Name"}
          </h2>
        )}

        {!isEditing ? (
          <>
            <p className="mb-4 text-sm text-gray-300">{description || "No description provided."}</p>
            <p className="mb-2"><strong>Start Date:</strong> {startDate || "Not set"}</p>
            <p className="mb-4"><strong>Deadline:</strong> {deadline || "Not set"}</p>

            <div className="flex gap-4">
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center gap-1 bg-zinc-700 hover:bg-zinc-600 px-4 py-2 rounded"
              >
                <Pencil size={16} /> Edit
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4">
              <label className="block mb-1 text-sm">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
              />

              <label className="block mb-1 text-sm">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
              />

              <label className="block mb-1 text-sm">Deadline</label>
              <input
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full mb-4 p-2 rounded bg-zinc-800 text-white"
              />
            </div>

            <div className="flex gap-4">
              <button
                onClick={handleSave}
                className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded"
              >
                Save
              </button>
              <button
                onClick={handleCancel}
                className="bg-gray-600 hover:bg-gray-700 px-4 py-2 rounded"
              >
                Cancel
              </button>
            </div>
          </>
        )}

        <div className="mt-6">
          <strong>Assigned Users:</strong>
          <div className="flex flex-wrap gap-2 mt-2">
            {assignedUsers.length > 0 ? assignedUsers.map((user, idx) => (
              <span key={idx} className="bg-blue-700/40 px-2 py-1 rounded text-sm">{user}</span>
            )) : <span className="text-gray-400 text-sm">None</span>}
          </div>
        </div>

        <div className="mt-6">
          <strong>Assigned Operations:</strong>
          <div className="flex flex-wrap gap-2 mt-2">
            {assignedOperations.length > 0 ? assignedOperations.map((op, idx) => (
              <span key={idx} className="bg-green-700/40 px-2 py-1 rounded text-sm">{op}</span>
            )) : <span className="text-gray-400 text-sm">None</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
