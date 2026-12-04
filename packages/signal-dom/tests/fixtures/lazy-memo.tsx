import { memo } from "@owanturist/signal-dom"

const Panel = () => <p>settings</p>
const Profile = () => <p>profile</p>

export const ProfilePanel = memo(Profile)
export default memo(Panel)
