/**
 * PURPOSE: Handle task-related operations with Firestore persistence
 * FEATURES: Firebase Storage uploads, link preview extraction, Firestore saving
 * FIXED: Uses Firestore instead of Realtime Database to match board context
 */

import { ref as storageRef, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  addDoc,
  updateDoc,
  writeBatch,
  serverTimestamp as firestoreServerTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { db, storage } from '../../utils/init-firebase'; // Use Firestore db, not Realtime database
import { extractMultipleLinkPreviews } from './linkPreviewService';
import { LinkPreview, TaskAttachment, CreateTaskData } from '../_types/board.types';

// File upload interface
export interface FileUpload {
  file: File;
  id: string;
  name: string;
  size: string;
  uploading: boolean;
  progress: number;
  url?: string;
  error?: string;
}

// Notification data for task assignment
interface TaskAssignmentNotification {
  taskId: string;
  taskTitle: string;
  boardName: string;
  boardId: string;
  assignedBy: string;
}

// Clean object by removing undefined values recursively
const cleanObject = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(cleanObject).filter(item => item !== undefined);
  
  const cleaned: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      const cleanedValue = cleanObject(value);
      if (cleanedValue !== undefined) {
        cleaned[key] = cleanedValue;
      }
    }
  }
  return cleaned;
};

/**
 * Upload files to Firebase Storage under Board Management folder
 */
export async function uploadTaskFiles(files: FileUpload[]): Promise<TaskAttachment[]> {
  const uploadPromises = files.map(async (fileUpload) => {
    try {
      const file = fileUpload.file;
      
      // Create unique filename with timestamp
      const timestamp = Date.now();
      const filename = `${timestamp}_${file.name}`;
      const fileRef = storageRef(storage, `Board Management/attachments/${filename}`);
      
      console.log('📎 Uploading file:', filename);
      
      // Upload file
      const uploadTask = uploadBytesResumable(fileRef, file);
      
      return new Promise<TaskAttachment>((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            console.log(`Upload progress for ${file.name}: ${progress}%`);
          },
          (error) => {
            console.error('❌ Upload error:', error);
            reject(error);
          },
          async () => {
            try {
              const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
              const attachment: TaskAttachment = {
                name: file.name,
                url: downloadURL,
                size: file.size,
                type: file.type,
                uploadedAt: new Date()
              };
              console.log('✅ File uploaded successfully:', file.name);
              resolve(attachment);
            } catch (error) {
              console.error('❌ Error getting download URL:', error);
              reject(error);
            }
          }
        );
      });
    } catch (error) {
      console.error('❌ Error uploading file:', error);
      throw error;
    }
  });

  try {
    const results = await Promise.all(uploadPromises);
    console.log('✅ All files uploaded successfully:', results.length);
    return results;
  } catch (error) {
    console.error('❌ Error uploading files:', error);
    throw new Error('Failed to upload one or more files');
  }
}

/**
 * Enhanced task creation with Firestore persistence
 */
export async function createTaskWithPreviews(
  taskData: CreateTaskData,
  boardId: string
): Promise<{ taskId: string; linkPreviews: LinkPreview[] }> {
  try {
    console.log('🚀 Creating task with previews for board:', boardId);
    console.log('📝 Task data:', taskData);

    // Validate required data
    if (!boardId) {
      throw new Error('Board ID is required');
    }
    if (!taskData.listId) {
      throw new Error('List ID is required');
    }
    if (!taskData.title?.trim()) {
      throw new Error('Task title is required');
    }

    // Extract link previews if links are provided
    let linkPreviews: LinkPreview[] = [];
    if (taskData.links && taskData.links.length > 0) {
      console.log('🔗 Extracting link previews for', taskData.links.length, 'links...');
      try {
        linkPreviews = await extractMultipleLinkPreviews(taskData.links, 'temp-task', 3);
        console.log('✅ Extracted', linkPreviews.length, 'link previews');
      } catch (error) {
        console.error('❌ Failed to extract link previews:', error);
        // Continue without previews if extraction fails
      }
    }

    // Calculate position - add to end of list
    console.log('📊 Calculating task position...');
    const tasksCollection = collection(db, 'boards', boardId, 'tasks');
    const tasksQuery = query(tasksCollection, where('listId', '==', taskData.listId));
    const tasksSnapshot = await getDocs(tasksQuery);
    
    const position = tasksSnapshot.size; // Number of existing tasks in the list
    console.log('📍 Task position calculated:', position);

    // Create a document reference for the new task
    const newTaskRef = doc(tasksCollection);
    const taskId = newTaskRef.id;
    
    console.log('🆔 Generated task ID:', taskId);

    // Prepare enhanced task data for Firestore
    const enhancedTaskData = {
      // Required fields
      id: taskId,
      boardId: boardId,
      listId: taskData.listId,
      title: taskData.title.trim(),
      status: 'todo' as const,
      position: position,
      
      // Optional fields (only include if defined)
      ...(taskData.description && { description: taskData.description.trim() }),
      ...(taskData.assignedTo && taskData.assignedTo.length > 0 && { assignedTo: taskData.assignedTo }),
      ...(taskData.priority && { priority: taskData.priority }),
      ...(taskData.tags && taskData.tags.length > 0 && { tags: taskData.tags }),
      ...(taskData.links && taskData.links.length > 0 && { links: taskData.links }),
      ...(linkPreviews.length > 0 && { linkPreviews: linkPreviews }),
      ...(taskData.attachments && taskData.attachments.length > 0 && { attachments: taskData.attachments }),
      ...(taskData.dueDate && { dueDate: Timestamp.fromDate(taskData.dueDate) }),
      
      // Timestamps using Firestore server timestamp
      createdAt: firestoreServerTimestamp(),
      updatedAt: firestoreServerTimestamp(),
      createdBy: 'system' // Should be set from auth context
    };

    console.log('🔧 Enhanced task data prepared:', {
      ...enhancedTaskData,
      linkPreviews: linkPreviews.length > 0 ? `${linkPreviews.length} previews` : 'none',
      attachments: taskData.attachments?.length || 0,
      createdAt: 'serverTimestamp()',
      updatedAt: 'serverTimestamp()'
    });

    // Clean the task data by removing undefined values
    const cleanedTaskData = cleanObject(enhancedTaskData);
    console.log('🧹 Task data cleaned, fields:', Object.keys(cleanedTaskData));

    // Save task to Firestore
    console.log('💾 Saving task to Firestore at path:', `boards/${boardId}/tasks/${taskId}`);
    
    try {
      await setDoc(newTaskRef, cleanedTaskData);
      console.log('✅ Task saved to Firestore successfully');
      
      // Verify the task was actually saved
      console.log('🔍 Verifying task was saved...');
      const verificationSnapshot = await getDoc(newTaskRef);
      
      if (verificationSnapshot.exists()) {
        console.log('✅ Task verification successful - task exists in Firestore');
        const savedTask = verificationSnapshot.data();
        console.log('📋 Saved task data:', {
          id: savedTask.id,
          title: savedTask.title,
          listId: savedTask.listId,
          status: savedTask.status,
          position: savedTask.position
        });
      } else {
        console.error('❌ Task verification failed - task not found in Firestore');
        throw new Error('Task was not saved to Firestore properly');
      }
      
    } catch (firestoreError) {
      console.error('❌ Firestore save error:', firestoreError);
      throw new Error(`Failed to save task to Firestore: ${firestoreError}`);
    }
    
    console.log('✅ Task created successfully with ID:', taskId);
    return { taskId, linkPreviews };
  } catch (error) {
    console.error('❌ Error creating task with previews:', error);
    throw error;
  }
}

/**
 * Update task with new links and extract previews
 */
export async function updateTaskLinks(
  taskId: string,
  boardId: string,
  newLinks: string[]
): Promise<LinkPreview[]> {
  try {
    console.log('🔄 Updating task links for task:', taskId);
    
    // Extract previews for new links
    let linkPreviews: LinkPreview[] = [];
    if (newLinks && newLinks.length > 0) {
      try {
        linkPreviews = await extractMultipleLinkPreviews(newLinks, taskId, 3);
        console.log('✅ Extracted', linkPreviews.length, 'previews for update');
      } catch (error) {
        console.error('❌ Failed to extract previews during update:', error);
      }
    }
    
    // Prepare update data
    const updateData = {
      links: newLinks,
      ...(linkPreviews.length > 0 && { linkPreviews: linkPreviews }),
      updatedAt: firestoreServerTimestamp()
    };
    
    // Clean the update data
    const cleanedUpdateData = cleanObject(updateData);
    
    // Update task in Firestore
    const taskRef = doc(db, 'boards', boardId, 'tasks', taskId);
    await updateDoc(taskRef, cleanedUpdateData);
    
    console.log('✅ Task links updated successfully');
    return linkPreviews;
  } catch (error) {
    console.error('❌ Error updating task links:', error);
    throw error;
  }
}

/**
 * Send task assignment notification to user (keeping Realtime Database for notifications)
 */
export async function sendTaskAssignmentNotification(
  userId: string,
  notificationData: TaskAssignmentNotification
): Promise<void> {
  try {
    console.log('📧 Sending assignment notification to:', userId);
    
    // Note: You may need to import Realtime Database functions for notifications
    // For now, this is a placeholder - implement based on your notification system
    console.log('⚠️ Notification system not implemented for Firestore version');
    
    // If you want to keep notifications in Realtime Database:
    // import { ref as dbRef, push, get } from 'firebase/database';
    // import { database } from '../../utils/init-firebase';
    
    // Then implement the notification logic using Realtime Database
    
  } catch (error) {
    console.error('❌ Error sending task assignment notification:', error);
    // Don't throw - notifications shouldn't break the main flow
  }
}

/**
 * Send task update notification (placeholder)
 */
export async function sendTaskUpdateNotification(
  userIds: string[],
  updateData: {
    taskId: string;
    taskTitle: string;
    updateType: 'status_change' | 'comment' | 'due_date' | 'priority';
    message: string;
    updatedBy: string;
  }
): Promise<void> {
  try {
    console.log('📧 Sending update notifications to:', userIds.length, 'users');
    console.log('⚠️ Notification system not implemented for Firestore version');
  } catch (error) {
    console.error('❌ Error sending task update notifications:', error);
    // Don't throw - notifications shouldn't break the main flow
  }
}

/**
 * Validate file before upload
 */
export function validateFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
    'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ];

  if (file.size > maxSize) {
    return { valid: false, error: 'File size exceeds 10MB limit' };
  }

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'File type not supported' };
  }

  return { valid: true };
}

/**
 * Get file type icon based on file extension/type
 */
export function getFileTypeIcon(filename: string, mimeType?: string): string {
  const extension = filename.split('.').pop()?.toLowerCase();
  
  // Image files
  if (mimeType?.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg'].includes(extension || '')) {
    return '🖼️';
  }
  
  // Document files
  if (['pdf'].includes(extension || '')) {
    return '📄';
  }
  
  if (['doc', 'docx'].includes(extension || '')) {
    return '📝';
  }
  
  if (['xls', 'xlsx'].includes(extension || '')) {
    return '📊';
  }
  
  if (['ppt', 'pptx'].includes(extension || '')) {
    return '📺';
  }
  
  // Text files
  if (['txt', 'md'].includes(extension || '')) {
    return '📄';
  }
  
  // Archive files
  if (['zip', 'rar', '7z'].includes(extension || '')) {
    return '📦';
  }
  
  // Default file icon
  return '📁';
}

/**
 * Bulk update task positions (for drag and drop)
 */
export async function updateTaskPositions(
  boardId: string,
  taskUpdates: Array<{ id: string; listId?: string; position: number }>
): Promise<void> {
  try {
    console.log('🔄 Updating task positions for', taskUpdates.length, 'tasks');
    
    // Use Firestore batch writes for atomic updates
    const batch = writeBatch(db);
    
    taskUpdates.forEach(({ id, listId, position }) => {
      const taskRef = doc(db, 'boards', boardId, 'tasks', id);
      const updateData: any = { 
        position, 
        updatedAt: firestoreServerTimestamp()
      };
      
      if (listId) {
        updateData.listId = listId;
      }
      
      // Clean the update data
      const cleanedData = cleanObject(updateData);
      batch.update(taskRef, cleanedData);
    });
    
    // Commit all updates atomically
    await batch.commit();
    
    console.log('✅ Task positions updated successfully');
  } catch (error) {
    console.error('❌ Error updating task positions:', error);
    throw error;
  }
}

/**
 * Get task by ID for verification
 */
export async function getTaskById(boardId: string, taskId: string): Promise<any | null> {
  try {
    const taskRef = doc(db, 'boards', boardId, 'tasks', taskId);
    const snapshot = await getDoc(taskRef);
    
    if (snapshot.exists()) {
      return { id: snapshot.id, ...snapshot.data() };
    } else {
      console.warn('⚠️ Task not found:', taskId);
      return null;
    }
  } catch (error) {
    console.error('❌ Error getting task:', error);
    throw error;
  }
}