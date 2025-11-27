import { Dimensions } from 'react-native';
import { FamilyMember } from './type';

const { width: screenWidth } = Dimensions.get('window');

export const NODE_WIDTH = 100;
export const NODE_HEIGHT = 100;
export const HORIZONTAL_SPACING = 120; // Increased from 60 to 120 for more space between siblings
export const VERTICAL_SPACING = 140; // Increased from 120 to 140 for better vertical spacing
export const SPOUSE_SPACING = 15; // NEW: Small spacing between husband and wife

type Node = {
  id: string;
  type: 'couple' | 'solo';
  fatherId?: string | undefined;
  motherId?: string | undefined;
  personId?: string;
  childrenPersonIds: string[];
  childrenNodeIds?: string[];
};

export function computeTreeLayout(familyMembers: FamilyMember[]) {
  const people = familyMembers;
  const byId = new Map(people.map(p => [p.id, p]));
  const coupleNodes = new Map<string, Node>();
  const soloNodes = new Map<string, Node>();

  // Collect children by their parent (backend stores only one parentId)
  // Group children by parent, considering the parent's spouse if exists
  const childrenByParent = new Map<string, string[]>();
  people.forEach(child => {
    const parentId = child.fatherId || child.motherId;
    if (parentId) {
      if (!childrenByParent.has(parentId)) {
        childrenByParent.set(parentId, []);
      }
      childrenByParent.get(parentId)!.push(child.id);
    }
  });

  // Create couple nodes for parents who have children
  childrenByParent.forEach((childrenIds, parentId) => {
    const parent = byId.get(parentId);
    if (!parent) return;
    
    const spouse = parent.spouseId ? byId.get(parent.spouseId) : undefined;
    
    if (spouse) {
      // Create couple node
      const key = [parent.id, spouse.id].sort().join('|');
      if (!coupleNodes.has(key)) {
        coupleNodes.set(key, {
          id: key,
          type: 'couple',
          fatherId: parent.gender === 'male' ? parent.id : spouse.id,
          motherId: parent.gender === 'female' ? parent.id : spouse.id,
          childrenPersonIds: childrenIds
        });
      }
    } else {
      // Single parent with children
      soloNodes.set(parentId, {
        id: parentId,
        type: 'solo',
        personId: parentId,
        childrenPersonIds: childrenIds
      });
    }
  });

  // Create couple nodes for childless spouse pairs
  people.forEach(p => {
    if (p.spouseId && !childrenByParent.has(p.id)) {
      const spouse = byId.get(p.spouseId);
      if (spouse) {
        const key = [p.id, spouse.id].sort().join('|');
        if (!coupleNodes.has(key)) {
          coupleNodes.set(key, {
            id: key,
            type: 'couple',
            fatherId: p.gender === 'male' ? p.id : spouse.id,
            motherId: p.gender === 'female' ? p.id : spouse.id,
            childrenPersonIds: []
          });
        }
      }
    }
  });

  // Create solo nodes for single people at root level (no parent, no spouse)
  people.forEach(p => {
    if (!p.fatherId && !p.motherId) {
      // Check if this person already in a couple node
      const alreadyInCouple = Array.from(coupleNodes.values()).some(
        n => n.fatherId === p.id || n.motherId === p.id
      );
      if (!alreadyInCouple && !p.spouseId && !soloNodes.has(p.id)) {
        soloNodes.set(p.id, {
          id: p.id,
          type: 'solo',
          personId: p.id,
          childrenPersonIds: []
        });
      }
    }
  });

  // Ensure every person has a node (fallback solo)
  people.forEach(p => {
    const inCouple = Array.from(coupleNodes.values()).some(n => n.fatherId === p.id || n.motherId === p.id);
    const isSoloExists = soloNodes.has(p.id);
    if (!inCouple && !isSoloExists) {
      soloNodes.set(p.id, { id: p.id, type: 'solo', personId: p.id, childrenPersonIds: [] });
    }
  });

  const nodes = new Map<string, Node>();
  coupleNodes.forEach((v, k) => nodes.set(k, v));
  soloNodes.forEach((v, k) => nodes.set(k, v));

  // Build person to node mapping
  const personToNode = new Map<string, string>();
  nodes.forEach((node, nodeId) => {
    if (node.type === 'couple') {
      if (node.fatherId) personToNode.set(node.fatherId, nodeId);
      if (node.motherId) personToNode.set(node.motherId, nodeId);
    } else if (node.type === 'solo' && node.personId) {
      personToNode.set(node.personId, nodeId);
    }
  });

  // Map children to their parent nodes
  nodes.forEach((node) => {
    const childNodeIds: string[] = [];
    (node.childrenPersonIds || []).forEach(childId => {
      const childNodeId = personToNode.get(childId);
      if (childNodeId) {
        childNodeIds.push(childNodeId);
      }
    });
    node.childrenNodeIds = Array.from(new Set(childNodeIds));
  });

  const allNodeIds = Array.from(nodes.keys());
  const childSet = new Set<string>();
  nodes.forEach(n => (n.childrenNodeIds || []).forEach(cid => childSet.add(cid)));
  const roots = allNodeIds.filter(id => !childSet.has(id));

  const nodeMeta = new Map<string, { width: number; xCenter?: number; level?: number }>();

  const computeWidth = (nodeId: string): number => {
    const node = nodes.get(nodeId);
    if (!node) return NODE_WIDTH;
    const children = node.childrenNodeIds || [];
    if (children.length === 0) {
      nodeMeta.set(nodeId, { width: NODE_WIDTH });
      return NODE_WIDTH;
    }
    const childWidths = children.map(c => computeWidth(c));
    const total = childWidths.reduce((s, w) => s + w, 0) + (children.length - 1) * HORIZONTAL_SPACING;
    const w = Math.max(NODE_WIDTH, total);
    nodeMeta.set(nodeId, { width: w });
    return w;
  };

  roots.forEach(r => computeWidth(r));

  const setPositions = (nodeId: string, offsetX: number, level: number) => {
    const meta = nodeMeta.get(nodeId);
    if (!meta) return;
    const width = meta.width;
    const centerX = offsetX + width / 2;
    meta.xCenter = centerX;
    meta.level = level;
    const node = nodes.get(nodeId);
    const children = node?.childrenNodeIds || [];
    if (children.length > 0) {
      let cursor = offsetX;
      children.forEach(c => {
        const cw = nodeMeta.get(c)!.width;
        setPositions(c, cursor, level + 1);
        cursor += cw + HORIZONTAL_SPACING;
      });
    }
  };

  let cursor = 0;
  roots.forEach(r => {
    const meta = nodeMeta.get(r);
    const w = meta ? meta.width : NODE_WIDTH;
    setPositions(r, cursor, 0);
    cursor += w + HORIZONTAL_SPACING;
  });

  // NEW: Handle orphans - members not connected to the tree (no path from roots)
  const connectedPersons = new Set<string>();
  const traverseConnected = (nodeId: string) => {
    const node = nodes.get(nodeId);
    if (!node) return;
    if (node.type === 'couple') {
      if (node.fatherId) connectedPersons.add(node.fatherId);
      if (node.motherId) connectedPersons.add(node.motherId);
    } else if (node.type === 'solo' && node.personId) {
      connectedPersons.add(node.personId);
    }
    (node.childrenNodeIds || []).forEach(traverseConnected);
  };
  roots.forEach(traverseConnected);

  const orphans = people.filter(p => !connectedPersons.has(p.id));
  const orphanSpacing = HORIZONTAL_SPACING * 1.5; // Wider spacing for orphans
  let orphanX = cursor + HORIZONTAL_SPACING * 2; // Start after main tree
  const orphanOffset = NODE_WIDTH / 2; // Center orphan nodes

  orphans.forEach(orphan => {
    const orphanNodeId = `orphan-${orphan.id}`;
    soloNodes.set(orphanNodeId, {
      id: orphanNodeId,
      type: 'solo',
      personId: orphan.id,
      childrenPersonIds: []
    });
    nodes.set(orphanNodeId, soloNodes.get(orphanNodeId)!);
    personToNode.set(orphan.id, orphanNodeId);

    // Position based on generation (y) and sequential x
    const genLevel = orphan.generation || 1;
    const y = (genLevel - 1) * (NODE_HEIGHT + VERTICAL_SPACING) + NODE_HEIGHT / 2;
    const xCenter = orphanX + orphanOffset;
    nodeMeta.set(orphanNodeId, { width: NODE_WIDTH, xCenter, level: genLevel });

    // Update cursor for next orphan
    orphanX += NODE_WIDTH + orphanSpacing;
  });

  const personPositions = new Map<string, { x: number; y: number; person: FamilyMember }>();
  nodes.forEach((node, nodeId) => {
    const meta = nodeMeta.get(nodeId);
    if (!meta) return;
    const level = meta.level ?? 0;
    const y = level * (NODE_HEIGHT + VERTICAL_SPACING) + NODE_HEIGHT / 2;
    const center = meta.xCenter!;
    if (node.type === 'couple') {
      const father = node.fatherId ? byId.get(node.fatherId) : undefined;
      const mother = node.motherId ? byId.get(node.motherId) : undefined;
      const halfGap = SPOUSE_SPACING / 2; // Use the new SPOUSE_SPACING constant for tighter spacing
      if (father) {
        personPositions.set(father.id, { x: center - NODE_WIDTH / 2 - halfGap, y, person: father });
      }
      if (mother) {
        personPositions.set(mother.id, { x: center + NODE_WIDTH / 2 + halfGap, y, person: mother });
      }
      if (!father && mother) {
        personPositions.set(mother!.id, { x: center, y, person: mother! });
      }
      if (!mother && father) {
        personPositions.set(father!.id, { x: center, y, person: father! });
      }
    } else if (node.type === 'solo') {
      const person = byId.get(node.personId!);
      if (person) personPositions.set(person.id, { x: center, y, person });
    } else {
      const person = byId.get(nodeId);
      if (person) personPositions.set(person.id, { x: center, y, person });
    }
  });

  type Conn = { from: { x: number; y: number }; to: { x: number; y: number }; type: 'parent-child' | 'spouse' };
  const connections: Conn[] = [];

  // Create connections between generations (parent → child)
  // Backend stores only one parentId (fatherId), but if that parent has a spouse,
  // we should draw the line from the midpoint between the couple
  const processedChildren = new Set<string>();
  
  people.forEach(child => {
    if ((child.fatherId || child.motherId) && !processedChildren.has(child.id)) {
      const childPos = personPositions.get(child.id);
      
      // Get the stored parent (could be father or mother based on backend data)
      const parentId = child.fatherId || child.motherId;
      const parent = parentId ? byId.get(parentId) : undefined;
      const parentPos = parentId ? personPositions.get(parentId) : undefined;
      
      if (childPos && parentPos && parent) {
        processedChildren.add(child.id);
        
        // Check if parent has a spouse
        const spouseId = parent.spouseId;
        const spousePos = spouseId ? personPositions.get(spouseId) : undefined;
        
        // Calculate parent connection point
        // If parent has spouse, connect from midpoint between couple
        // Otherwise, connect from single parent
        const parentX = spousePos
          ? (parentPos.x + spousePos.x) / 2  // Midpoint of couple
          : parentPos.x;                      // Single parent
        const parentY = parentPos.y;
        
        // Draw line from parent(s) to child
        connections.push({
          from: { x: parentX, y: parentY + NODE_HEIGHT / 2 },
          to: { x: childPos.x, y: childPos.y - NODE_HEIGHT / 2 },
          type: 'parent-child'
        });
      }
    }
  });

  const spousePairs = new Set<string>();
  people.forEach(p => {
    if (p.spouseId) {
      const a = p.id, b = p.spouseId;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!spousePairs.has(key)) {
        const aPos = personPositions.get(a);
        const bPos = personPositions.get(b);
        if (aPos && bPos) {
          spousePairs.add(key);
          connections.push({
            from: { x: aPos.x + NODE_WIDTH / 2, y: aPos.y },
            to: { x: bPos.x - NODE_WIDTH / 2, y: bPos.y },
            type: 'spouse'
          });
        }
      }
    }
  });

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  personPositions.forEach(({ x, y }) => {
    minX = Math.min(minX, x - NODE_WIDTH / 2);
    maxX = Math.max(maxX, x + NODE_WIDTH / 2);
    minY = Math.min(minY, y - NODE_HEIGHT / 2);
    maxY = Math.max(maxY, y + NODE_HEIGHT / 2);
  });

  if (!isFinite(minX)) { minX = 0; maxX = NODE_WIDTH; minY = 0; maxY = NODE_HEIGHT; }

  const width = maxX - minX + 200;
  const height = maxY - minY + 200;
  const offsetX = -minX + 100;
  const offsetY = -minY + 100;

  return {
    personPositions,
    connections,
    canvas: { width, height, offsetX, offsetY },
  };
}