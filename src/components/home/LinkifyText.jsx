import React from 'react';

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

export default function LinkifyText({ children, className }) {
  if (!children || typeof children !== 'string') {
    return <span className={className}>{children}</span>;
  }

  const parts = children.split(URL_REGEX);
  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (URL_REGEX.test(part)) {
          return (
            <a
              key={i}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:text-primary/80 break-all"
            >
              {part}
            </a>
          );
        }
        return <React.Fragment key={i}>{part}</React.Fragment>;
      })}
    </span>
  );
}