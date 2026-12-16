import React from 'react';
import { tokenizeMathText } from '../../services/mathFormatting';

/**
 * SvgMathText
 * Renders plain math/prose strings inside SVG <text> using clean <tspan> subscripts and superscripts
 * backed by tokenizeMathText() from mathFormatting.js.
 */
const SvgMathText = ({
  text,
  x = 0,
  y = 0,
  fill = 'currentColor',
  fontSize = 12,
  fontWeight = 600,
  fontFamily = 'var(--font-retro)',
  textAnchor = 'middle',
  dominantBaseline = 'central',
  className = '',
  style = undefined,
}) => {
  if (text === null || text === undefined || text === '') return null;
  const tokens = tokenizeMathText(String(text));

  const getShift = (tok) => (tok?.type === 'sub' ? 3 : tok?.type === 'sup' ? -4 : 0);
  const spans = tokens.map((tok, idx) => {
    const targetShift = getShift(tok);
    const prevShift = idx > 0 ? getShift(tokens[idx - 1]) : 0;
    const tokSize = tok.type === 'sub' || tok.type === 'sup' ? '0.74em' : undefined;
    return {
      value: tok.value,
      dy: targetShift - prevShift,
      tokSize,
    };
  });

  return (
    <text
      x={x}
      y={y}
      fill={fill}
      fontSize={fontSize}
      fontWeight={fontWeight}
      fontFamily={fontFamily}
      textAnchor={textAnchor}
      dominantBaseline={dominantBaseline}
      className={className}
      style={style}
    >
      {spans.map((sp, idx) => (
        <tspan key={idx} dy={sp.dy !== 0 ? sp.dy : undefined} fontSize={sp.tokSize}>
          {sp.value}
        </tspan>
      ))}
    </text>
  );
};

export default SvgMathText;
