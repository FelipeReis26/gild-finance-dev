import { useApp } from '../context/AppContext.jsx'

// Phone forms: Cancel and Save together in one bar pinned above the home
// bar, so saving is as close as cancelling. Cancel takes one part of the
// width and Save two. Inside a <form>, `submit` makes Save submit it. With
// no save at all (a trip) the bar holds Cancel alone.
export default function SaveBar({ onCancel, onSave, submit, saveLabel, disabled }) {
  const { t } = useApp()
  const hasSave = submit || onSave
  return (
    <div className="save-bar">
      <button type="button" className="secondary-button" onClick={onCancel}>
        {t('cancel')}
      </button>
      {hasSave && (
        <button type={submit ? 'submit' : 'button'} className="primary-button" onClick={submit ? undefined : onSave} disabled={disabled}>
          {saveLabel || t('save')}
        </button>
      )}
    </div>
  )
}
