import { useState, useMemo } from 'react';
import {
  AVAILABLE_FORUM_ICONS, AvailableIconName,
  isValidIconName, getDefaultIcon, IconConfig,
} from '../_types/forums';

interface IconOption {
  iconName: AvailableIconName;
  displayName: string;
  category: string;
}

export default function useIconSelection() {
  const [selectedIcon, setSelectedIcon] = useState<IconConfig>(getDefaultIcon());
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  /* Build searchable list */
  const iconOptions = useMemo<IconOption[]>(() =>
    (Object.keys(AVAILABLE_FORUM_ICONS) as AvailableIconName[]).map(iconName => {
      const category = iconName.match(/^[A-Za-z]+/)?.[0] ?? 'other';
      const displayName = iconName.replace(/([A-Z])/g, ' $1').trim();
      return { iconName, displayName, category: category.toLowerCase() };
    }).sort((a, b) => a.displayName.localeCompare(b.displayName)), []);

  const filteredIcons = useMemo(() =>
    iconOptions.filter(o =>
      (selectedCategory === 'all' || o.category === selectedCategory) &&
      (o.displayName.toLowerCase().includes(searchTerm.toLowerCase())
       || o.iconName.toLowerCase().includes(searchTerm.toLowerCase()))
    ), [iconOptions, searchTerm, selectedCategory]);

  const categories = useMemo(() =>
    ['all', ...Array.from(new Set(iconOptions.map(o => o.category))).sort()], [iconOptions]);

  /* Mutators */
  const selectIcon = (name: AvailableIconName, color?: string, size?: number) => {
    if (!isValidIconName(name)) return;
    setSelectedIcon({ iconName: name, color: color ?? '#71717A', size: size ?? 24 });
  };
  const updateIconColor = (c: string) => setSelectedIcon(p => ({ ...p, color: c }));
  const updateIconSize  = (s: number) => setSelectedIcon(p => ({ ...p, size: s }));
  const resetToDefault  = (t: 'category' | 'forum' = 'forum') => setSelectedIcon(getDefaultIcon(t));

  return {
    /* stateful */
    selectedIcon, searchTerm, setSearchTerm, selectedCategory, setSelectedCategory,

    /* data */
    categories, filteredIcons, iconOptions,
    popularColors: ['#71717A', '#EF4444', '#F59E0B', '#10B981', '#3B82F6',
                    '#8B5CF6', '#EC4899', '#06B6D4', '#F97316', '#6366F1'],

    /* actions */
    selectIcon, updateIconColor, updateIconSize, resetToDefault,
  };
}
