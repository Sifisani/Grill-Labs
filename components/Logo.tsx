
import React from 'react';

export const Logo = ({ className = "w-10 h-10", showText = false }: { className?: string, showText?: boolean }) => {
  // If showText is true, we display the full wordmark. 
  // If false, we display a monogram icon "GL" for compact spaces.
  
  if (showText) {
    return (
      <svg className={className} viewBox="0 0 220 80" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <filter id="shadow" x="-2" y="0" width="200%" height="200%">
            <feDropShadow dx="1" dy="2" stdDeviation="1" floodColor="#000" floodOpacity="0.15"/>
          </filter>
        </defs>
        
        {/* Grill - Orange */}
        <text 
          x="5" 
          y="50" 
          fontFamily="'Lobster', cursive" 
          fontSize="48" 
          fill="#F97316"
          filter="url(#shadow)"
        >
          Grill
        </text>
        
        {/* Labs - Blue */}
        <text 
          x="95" 
          y="50" 
          fontFamily="'Lobster', cursive" 
          fontSize="48" 
          fill="#3B82F6"
          filter="url(#shadow)"
        >
          Labs
        </text>
        
        {/* Tagline */}
        <text 
          x="110" 
          y="72" 
          textAnchor="middle" 
          fontFamily="'Inter', sans-serif" 
          fontSize="10" 
          fontWeight="600" 
          fill="#6B7280" 
          letterSpacing="0.5"
        >
          Business made digital
        </text>
      </svg>
    );
  }

  // Icon Mode: "GL" Monogram
  return (
    <svg className={className} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
       <circle cx="50" cy="50" r="48" fill="white" fillOpacity="0.0" /> 
       {/* Background circle optional, keeping transparent for versatility */}
       
       <text 
         x="50" 
         y="70" 
         textAnchor="middle" 
         fontFamily="'Lobster', cursive" 
         fontSize="70" 
       >
         <tspan fill="#F97316">G</tspan>
         <tspan fill="#3B82F6" dx="-5">L</tspan>
       </text>
    </svg>
  );
};
