import React from 'react';
import { tokenizeMathText } from '../../services/mathFormatting';

/**
 * MathText
 * Renders plain math/prose strings with clean HTML <sub> and <sup> elements
 * via tokenizeMathText(), keeping exports/strings pure while eliminating raw `_` and `^`.
 */
const MathText = ({ text, children, className, style }) => {
  const content = text !== undefined ? text : children;
  if (content === null || content === undefined || content === '') return null;
  if (typeof content !== 'string') return content;

  const tokens = tokenizeMathText(content);
  const rendered = tokens.map((tok, idx) => {
    if (tok.type === 'sub') return <sub key={idx}>{tok.value}</sub>;
    if (tok.type === 'sup') return <sup key={idx}>{tok.value}</sup>;
    return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
  });

  if (className || style) {
    return (
      <span className={className} style={style}>
        {rendered}
      </span>
    );
  }
  return <>{rendered}</>;
};

export default MathText;
