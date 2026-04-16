import {ChangeEventHandler, ReactNode, useState} from "react";

interface Props {
    id: string
    value?: string
    autoComplete?: string
    autoFocus?: boolean
    onChange?: ChangeEventHandler<HTMLInputElement>
    children?: ReactNode
}

export default function PasswordToggle({id, value, autoComplete, autoFocus, onChange, children}: Props) {
    const [isPasswordVisible, setIsPasswordVisible] = useState(false)
    return <div className="form-group">
        <label htmlFor={id}>{children}</label>
        <input
            id={id}
            type={isPasswordVisible ? 'text' : 'password'}
            value={value}
            placeholder={isPasswordVisible ? 'mot de passe' : '••••••••'}
            autoComplete={autoComplete || 'current-password'}
            onChange={onChange}
            required
            autoFocus={autoFocus}
        />
        <div>
            <input type="checkbox"
                   className="toggle-password"
                   id={'toggle-' + id}
                   onChange={event => setIsPasswordVisible(event.target.checked)}
                   style={{width: 'fit-content', marginRight: '5px'}}
            />
            <label htmlFor={'toggle-' + id}>Afficher le mot de passe</label>
        </div>
    </div>
}
