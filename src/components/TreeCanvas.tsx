import React from 'react';
import { View, TouchableOpacity, Text, Image, StyleSheet } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { FamilyMember } from '../screens/GiaPha/type';

type PersonPos = {
  x: number;
  y: number;
  person: FamilyMember;
};

type Conn = { 
  from: { x: number; y: number }; 
  to: { x: number; y: number }; 
  type: 'parent-child' | 'spouse' 
};

type Props = {
  personPositions: Map<string, PersonPos>;
  connections: Conn[];
  canvas: { width: number; height: number; offsetX: number; offsetY: number };
  onPressNode?: (member: FamilyMember) => void;
  nodeStyles?: any;
  scale?: number;
};

const BASE_NODE_WIDTH = 100;
const BASE_NODE_HEIGHT = 100;

const isUri = (s?: string) => {
  if (!s) return false;
  const lower = s.toLowerCase();
  return lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('file://') || lower.startsWith('content://') || lower.startsWith('data:');
};

const initialsFromName = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
};

const TreeCanvas: React.FC<Props> = ({ 
  personPositions, 
  connections, 
  canvas, 
  onPressNode, 
  nodeStyles, 
  scale = 1 
}) => {
  const canvasWidth = Math.max(canvas.width, 1);
  const canvasHeight = Math.max(canvas.height, 1);
  const offsetX = canvas.offsetX;
  const offsetY = canvas.offsetY;

  const NODE_WIDTH = BASE_NODE_WIDTH;
  const NODE_HEIGHT = BASE_NODE_HEIGHT;
  const BORDER_RADIUS = 12;

  return (
    <View style={{ 
      width: canvasWidth, 
      height: canvasHeight, 
      position: 'relative',
      backgroundColor: '#f9fafb',
    }}>
      {/* SVG for connections */}
      <Svg 
        height={canvasHeight} 
        width={canvasWidth} 
        style={StyleSheet.absoluteFill}
      >
        {connections.map((conn, i) => {
          const fromX = conn.from.x + offsetX;
          const fromY = conn.from.y + offsetY;
          const toX = conn.to.x + offsetX;
          const toY = conn.to.y + offsetY;

          if (conn.type === 'spouse') {
            return (
              <Line
                key={`conn-${i}`}
                x1={fromX}
                y1={fromY}
                x2={toX}
                y2={toY}
                stroke="#374151"
                strokeWidth={4}
                strokeLinecap="round"
              />
            );
          } else {
            const midY = (fromY + toY) / 2;
            return (
              <Path
                key={`conn-${i}`}
                d={`M ${fromX} ${fromY} L ${fromX} ${midY} L ${toX} ${midY} L ${toX} ${toY}`}
                stroke="#64748B"
                strokeWidth={2}
                fill="none"
              />
            );
          }
        })}
      </Svg>

      {/* Nodes */}
      {Array.from(personPositions.values()).map(({ x, y, person }) => {
        const nodeX = x + offsetX;
        const nodeY = y + offsetY;
        const bgColor = person.gender === 'male' ? '#3B82F6' : person.gender === 'female' ? '#EC4899' : '#6b7280';

        return (
          <TouchableOpacity
            key={person.id}
            onPress={() => onPressNode?.(person)}
            activeOpacity={0.9}
            style={[
              {
                position: 'absolute',
                left: nodeX - NODE_WIDTH / 2,
                top: nodeY - NODE_HEIGHT / 2,
                width: NODE_WIDTH,
                height: NODE_HEIGHT,
                borderRadius: BORDER_RADIUS,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 4.5,
                elevation: 6,
                borderWidth: 3,
                borderColor: '#fff',
                overflow: 'hidden',
                backgroundColor: bgColor,
              },
              nodeStyles,
            ]}
          >
            {isUri(person.avatar) ? (
              <>
                <Image 
                  source={{ uri: person.avatar }} 
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
                {/* Gradient overlay for text readability */}
                <View style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: '50%',
                  backgroundColor: 'rgba(0,0,0,0.4)',
                }} />
                <View style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  padding: 4,
                  paddingBottom: 6,
                }}>
                  <Text 
                    style={[styles.name, { fontSize: 12 }]} 
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  {person.birthYear ? (
                    <Text style={[styles.year, { fontSize: 10 }]}>
                      {person.birthYear}
                    </Text>
                  ) : null}
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.emoji, { marginTop: 8 }]}>
                  {person.avatar || (person.gender === 'male' ? '👨' : '👩')}
                </Text>
                <View style={{ 
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  right: 0,
                  padding: 4,
                  paddingBottom: 6,
                }}>
                  <Text 
                    style={[styles.name, { fontSize: 12 }]} 
                    numberOfLines={1}
                  >
                    {person.name}
                  </Text>
                  {person.birthYear ? (
                    <Text style={[styles.year, { fontSize: 10 }]}>
                      {person.birthYear}
                    </Text>
                  ) : null}
                </View>
              </>
            )}
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  emoji: { 
    fontSize: 40, 
    color: '#fff',
    textAlign: 'center',
  },
  name: { 
    color: '#fff', 
    fontWeight: '700', 
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  year: { 
    color: '#fff', 
    opacity: 0.95,
    fontWeight: '500',
    textAlign: 'center',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});

export default TreeCanvas;