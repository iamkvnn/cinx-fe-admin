import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReviewNotesApi, type ReviewNote, type ReviewNoteInput } from "../api/reviewNotes"

/** The located review notes of a course (drafted while reviewing, sent with the rejection) and their mutations. */
export function useCourseReviewNotes(id: string | undefined, isReviewing: boolean) {
  const queryClient = useQueryClient()
  const notesKey = ['course-review-notes', id]
  const notesQuery = useQuery({
    queryKey: notesKey,
    queryFn: () => ReviewNotesApi.drafts(id as string),
    enabled: !!id && isReviewing,
    retry: false
  })
  const notes: ReviewNote[] = notesQuery.data ?? []
  const refreshNotes = () => queryClient.invalidateQueries({ queryKey: notesKey })
  const createNote = useMutation({
    mutationFn: (input: ReviewNoteInput) => ReviewNotesApi.create(id as string, input),
    onSuccess: refreshNotes
  })
  const updateNote = useMutation({
    mutationFn: ({ note, content }: { note: ReviewNote, content: string }) =>
      ReviewNotesApi.update(id as string, note.id, {
        target: note.target,
        lessonId: note.lessonId ?? undefined,
        videoSecond: note.videoSecond ?? undefined,
        content
      }),
    onSuccess: refreshNotes
  })
  const deleteNote = useMutation({
    mutationFn: (note: ReviewNote) => ReviewNotesApi.remove(id as string, note.id),
    onSuccess: refreshNotes
  })

  return { notesKey, notes, notesLoading: notesQuery.isLoading, createNote, updateNote, deleteNote }
}
