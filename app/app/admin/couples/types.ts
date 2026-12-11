export type RoomMember = { user_id: string; name: string | null; email: string | null }

export type AdminRoom = {
    room_id: string
    members: RoomMember[]
    both_answered: number
    last_answer_at: string | null
}

export type RoomAnswer = { user_id: string; name: string | null; answer_text: string; created_at: string }

export type AdminRoomQuestion = {
    daily_question_id: string
    date_key: string
    question_text: string
    category: string | null
    answers: RoomAnswer[]
}

export function memberName(m: { name: string | null; email?: string | null }) {
    return m.name || m.email || 'Uten navn'
}

export function coupleTitle(members: RoomMember[]) {
    if (members.length === 0) return 'Tomt rom'
    return members.map(memberName).join(' & ')
}
