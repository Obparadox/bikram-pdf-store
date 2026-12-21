import { exams } from '../../utils/library';

export function ExamChoices({selected=[]}:{selected?:string[]}) {
  return <fieldset className="sm:col-span-2">
    <legend className="font-semibold">Exam collections</legend>
    <p className="text-xs my-2">Add this book to more collections. Title and tag matches are automatic. Up to 8 exam labels per book.</p>
    <div className="flex flex-wrap gap-2">
      {exams.map(({name})=><label key={name} className="flex items-center gap-2 border rounded-lg p-2 text-xs cursor-pointer">
        <input type="checkbox" name="examChoice" value={name} defaultChecked={selected.includes(name)}/>{name}
      </label>)}
    </div>
  </fieldset>;
}
