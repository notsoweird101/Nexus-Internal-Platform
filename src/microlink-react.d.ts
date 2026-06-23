declare module '@microlink/react' {
    import { ComponentType, ReactNode } from 'react';
  
    export interface MicrolinkProps {
      url: string;
      size?: 'normal' | 'large' | 'small';
      contrast?: boolean;
      media?: 'video' | 'image' | 'logo' | 'screenshot' | 'audio';
      mediaProps?: Record<string, any>;
      className?: string;
      style?: React.CSSProperties;
      setData?: (data: any) => void;
      autoPlay?: boolean;
      controls?: boolean;
      muted?: boolean;
      loop?: boolean;
      playsInline?: boolean;
      lazy?: boolean;
      fetchData?: () => Promise<any>;
      loading?: ReactNode;
      direction?: 'ltr' | 'rtl';
      reverse?: boolean;
      target?: string;
      rel?: string;
      children?: ReactNode;
      showTitle?: boolean;
      showDescription?: boolean;
      showUrl?: boolean;
    }
  
    const Microlink: ComponentType<MicrolinkProps>;
    
    export default Microlink;
  }