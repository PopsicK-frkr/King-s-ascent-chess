import React, { useEffect, useState } from 'react';
import './ScaleWrapper.css';

interface ScaleWrapperProps {
  children: React.ReactNode;
}

const ScaleWrapper: React.FC<ScaleWrapperProps> = ({ children }) => {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const handleResize = () => {
      // Calcolo scala identico a prima
      const scaleX = window.innerWidth / 1920;
      const scaleY = window.innerHeight / 1080;
      setScale(Math.min(scaleX, scaleY));
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <div className="scale-outer-container">
      <div 
        className="scale-inner-container" 
        style={{ 
          // SOLO scala, niente translate o posizionamento assoluto qui
          transform: `scale(${scale})`,
          width: '1920px',
          height: '1080px',
        }}
      >
        {children}
      </div>
    </div>
  );
};

export default ScaleWrapper;
