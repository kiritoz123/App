export interface FamilyMember {
  id: string;
  name: string;
  role: string;
  birthYear: string;
  deathYear?: string;
  avatar: string;
  biography?: string;
  stories?: string;
  generation: number;
  isPremium?: boolean;
  spouseId?: string;
  gender?: 'male' | 'female';
  fatherId?: string;
  motherId?: string;
}

export interface Memorial {
  id: string;
  memberId: string;
  type: 'image' | 'video' | 'text' | 'audio' | 'file';
  title: string;
  content: string;
  date: string;
}

export interface Tribute {
  id: string;
  memberId: string;
  type: 'text' | 'audio';
  content: string;
  author: string;
  date: string;
}

export interface Event {
  id: string;
  memberId?: string;
  title: string;
  date: string;
  time: string;
  type: 'anniversary' | 'memorial' | 'other';
  notifyVia: ('sms' | 'email')[];
  description?: string;
}

export interface Couple {
  husband: FamilyMember;
  wife?: FamilyMember;
}