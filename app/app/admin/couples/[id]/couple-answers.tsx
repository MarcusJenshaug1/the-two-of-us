import { TranslatePanel, Translated } from '../../translation'
import { SeSomKnapp } from '../../se-som-knapp'
import { coupleTitle, memberName, type AdminRoom, type AdminRoomQuestion } from '../types'

const nf = new Intl.NumberFormat('nb-NO')

function formatDay(date: string) {
    return new Date(`${date}T12:00:00Z`).toLocaleDateString('nb-NO', {
        timeZone: 'UTC',
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

export function CoupleAnswers({ room, questions }: { room: AdminRoom; questions: AdminRoomQuestion[] }) {
    // Current members first, then anyone who answered here but has since left the room.
    const columns = room.members.map((m) => ({ user_id: m.user_id, label: memberName(m) }))
    for (const q of questions) {
        for (const a of q.answers) {
            if (!columns.some((c) => c.user_id === a.user_id)) {
                columns.push({ user_id: a.user_id, label: `${memberName(a)} (tidligere)` })
            }
        }
    }
    const gridCols = columns.length >= 2 ? 'sm:grid-cols-2' : ''
    const texts = questions.flatMap((q) => [q.question_text, ...q.answers.map((a) => a.answer_text)])

    return (
        <>
            <div className="space-y-1">
                <h1 className="text-2xl font-semibold tracking-tight">{coupleTitle(room.members)}</h1>
                <p className="text-sm text-muted-foreground">
                    {nf.format(questions.length)} spørsmål besvart · begge svarte på {nf.format(room.both_answered)}
                </p>
                {room.members.some((m) => m.email) && (
                    <p className="text-xs text-muted-foreground">
                        {room.members.map((m) => m.email).filter(Boolean).join(' · ')}
                    </p>
                )}
                {room.members.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                        {room.members.map((m) => (
                            <SeSomKnapp key={m.user_id} userId={m.user_id} navn={memberName(m)} />
                        ))}
                    </div>
                )}
            </div>

            {questions.length > 0 && <TranslatePanel texts={texts} />}

            {questions.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ingen svar ennå.</p>
            ) : (
                <ul className="space-y-3">
                    {questions.map((q) => (
                        <li key={q.daily_question_id} className="bg-card border border-border rounded-2xl p-4 space-y-3">
                            <div className="flex items-baseline justify-between gap-3 text-[11px] text-muted-foreground">
                                <span>{formatDay(q.date_key)}</span>
                                {q.category && <span className="uppercase tracking-wider">{q.category}</span>}
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium">{q.question_text}</p>
                                <Translated text={q.question_text} />
                            </div>
                            <div className={`grid gap-3 ${gridCols}`}>
                                {columns.map((c) => {
                                    const answer = q.answers.find((a) => a.user_id === c.user_id)
                                    if (!answer && !room.members.some((m) => m.user_id === c.user_id)) return null
                                    return (
                                        <div key={c.user_id} className="rounded-xl bg-background border border-border p-3 space-y-1">
                                            <p className="text-[11px] font-medium text-rose-600">{c.label}</p>
                                            {answer ? (
                                                <>
                                                    <p className="text-sm whitespace-pre-wrap">{answer.answer_text}</p>
                                                    <Translated text={answer.answer_text} />
                                                </>
                                            ) : (
                                                <p className="text-sm italic text-muted-foreground">Ikke svart</p>
                                            )}
                                        </div>
                                    )
                                })}
                            </div>
                        </li>
                    ))}
                </ul>
            )}
        </>
    )
}
